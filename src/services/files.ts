import { randomUUID } from "node:crypto";

import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import { getEnv } from "@/config/env";
import type { FilePurpose } from "@/generated/prisma/client";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { prisma } from "@/lib/db/prisma";
import { assertCapacity } from "@/services/billing";

const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
  "text/plain",
  "text/csv",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

const MAX_BYTES = 10 * 1024 * 1024;

let client: S3Client | null = null;
let bucketReady = false;

function storage() {
  const env = getEnv();
  client ??= new S3Client({
    region: env.S3_REGION,
    endpoint: env.S3_ENDPOINT,
    forcePathStyle: env.S3_FORCE_PATH_STYLE,
    credentials: { accessKeyId: env.S3_ACCESS_KEY, secretAccessKey: env.S3_SECRET_KEY },
  });
  return client;
}

export async function ensureBucket() {
  if (bucketReady) return;
  const bucket = getEnv().S3_BUCKET;
  const s3 = storage();
  try {
    await s3.send(new HeadBucketCommand({ Bucket: bucket }));
  } catch {
    await s3.send(new CreateBucketCommand({ Bucket: bucket }));
  }
  bucketReady = true;
}

export async function storeFile(input: {
  workspaceId?: string | null;
  uploaderId: string;
  purpose: FilePurpose;
  filename: string;
  mimeType: string;
  bytes: Buffer;
  commentId?: string | null;
  taskId?: string | null;
}) {
  if (!ALLOWED_MIME.has(input.mimeType)) throw new ValidationError("نوع فایل مجاز نیست.");
  if (input.bytes.byteLength === 0 || input.bytes.byteLength > MAX_BYTES) {
    throw new ValidationError("حجم فایل باید کمتر از ۱۰ مگابایت باشد.");
  }
  if (!matchesSignature(input.mimeType, input.bytes)) {
    throw new ValidationError("محتوای فایل با نوع اعلام‌شده هم‌خوانی ندارد.");
  }
  if (input.workspaceId) await assertCapacity(input.workspaceId, "storage", input.bytes.byteLength);
  await ensureBucket();
  const objectKey = `${input.purpose.toLowerCase()}/${randomUUID()}-${sanitizeName(input.filename)}`;
  const file = await prisma.file.create({
    data: {
      workspaceId: input.workspaceId,
      uploaderId: input.uploaderId,
      bucket: getEnv().S3_BUCKET,
      objectKey,
      filename: input.filename.slice(0, 180),
      mimeType: input.mimeType,
      size: input.bytes.byteLength,
      purpose: input.purpose,
      status: "PENDING",
      commentId: input.commentId,
    },
  });
  try {
    await storage().send(
      new PutObjectCommand({
        Bucket: file.bucket,
        Key: objectKey,
        Body: input.bytes,
        ContentType: input.mimeType,
        ContentLength: input.bytes.byteLength,
      }),
    );
  } catch (error) {
    await prisma.file.update({ where: { id: file.id }, data: { status: "FAILED" } });
    throw error;
  }
  const ready = await prisma.file.update({ where: { id: file.id }, data: { status: "READY" } });
  if (input.taskId) {
    await prisma.taskAttachment.create({ data: { taskId: input.taskId, fileId: ready.id } });
  }
  return ready;
}

export async function signedDownloadUrl(fileId: string) {
  const file = await prisma.file.findFirst({ where: { id: fileId, status: "READY" } });
  if (!file) throw new NotFoundError("فایل پیدا نشد.");
  const env = getEnv();
  const signer = new S3Client({
    region: env.S3_REGION,
    endpoint: env.S3_PUBLIC_ENDPOINT || env.S3_ENDPOINT,
    forcePathStyle: env.S3_FORCE_PATH_STYLE,
    credentials: { accessKeyId: env.S3_ACCESS_KEY, secretAccessKey: env.S3_SECRET_KEY },
  });
  const url = await getSignedUrl(signer, new GetObjectCommand({ Bucket: file.bucket, Key: file.objectKey }), {
    expiresIn: 60,
  });
  return { file, url };
}

export async function removeStoredFile(fileId: string) {
  const file = await prisma.file.findUnique({ where: { id: fileId } });
  if (!file) return;
  await storage().send(new DeleteObjectCommand({ Bucket: file.bucket, Key: file.objectKey })).catch(() => undefined);
  await prisma.file.delete({ where: { id: fileId } });
}

export async function cleanupAbandonedFiles() {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const files = await prisma.file.findMany({ where: { status: "PENDING", createdAt: { lt: cutoff } }, take: 100 });
  for (const file of files) await removeStoredFile(file.id);
}

function sanitizeName(filename: string) {
  return filename.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-80) || "file";
}

function matchesSignature(mimeType: string, bytes: Buffer) {
  if (bytes.length < 4) return mimeType.startsWith("text/");
  const hex = bytes.subarray(0, 8).toString("hex");
  if (mimeType === "image/jpeg") return hex.startsWith("ffd8ff");
  if (mimeType === "image/png") return hex.startsWith("89504e47");
  if (mimeType === "image/gif") return hex.startsWith("47494638");
  if (mimeType === "image/webp") return bytes.subarray(0, 4).toString() === "RIFF";
  if (mimeType === "application/pdf") return bytes.subarray(0, 4).toString() === "%PDF";
  if (mimeType.startsWith("text/")) return !bytes.subarray(0, 64).includes(0);
  return true;
}
