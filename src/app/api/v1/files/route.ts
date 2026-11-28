import { NextResponse } from "next/server";

import { PERMISSIONS } from "@/config/permissions";
import { AppError } from "@/lib/errors";
import { assertPermission, requireUser, requireWorkspace } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { storeFile } from "@/services/files";
import { setAvatar } from "@/services/users";

export async function POST(request: Request) {
  try {
    const url = new URL(request.url);
    const purpose = url.searchParams.get("purpose");
    const workspaceSlug = url.searchParams.get("workspace");
    const taskId = url.searchParams.get("taskId");
    const form = await request.formData();
    const upload = form.get("file");
    if (!(upload instanceof File)) return NextResponse.json({ ok: false, message: "فایلی انتخاب نشده است." }, { status: 400 });
    const bytes = Buffer.from(await upload.arrayBuffer());
    const session = await requireUser();

    if (purpose === "avatar" || (!workspaceSlug && !taskId)) {
      const file = await storeFile({
        uploaderId: session.user.id,
        purpose: "AVATAR",
        filename: upload.name,
        mimeType: upload.type,
        bytes,
      });
      await setAvatar(session.user.id, `/api/v1/files/${file.id}`);
      return NextResponse.redirect(new URL("/account", request.url));
    }

    if (!workspaceSlug) return NextResponse.json({ ok: false, message: "فضای کاری مشخص نیست." }, { status: 400 });
    const context = await requireWorkspace(workspaceSlug);

    if (purpose === "logo") {
      assertPermission(context, PERMISSIONS.WORKSPACE_UPDATE);
      const file = await storeFile({
        workspaceId: context.workspace.id,
        uploaderId: session.user.id,
        purpose: "WORKSPACE_LOGO",
        filename: upload.name,
        mimeType: upload.type,
        bytes,
      });
      await prisma.workspace.update({ where: { id: context.workspace.id }, data: { logoFileId: file.id } });
      return NextResponse.redirect(new URL(`/w/${workspaceSlug}/settings`, request.url));
    }

    if (!taskId) return NextResponse.json({ ok: false, message: "کار مشخص نیست." }, { status: 400 });
    assertPermission(context, PERMISSIONS.TASKS_UPDATE);
    const task = await prisma.task.findFirst({ where: { id: taskId, workspaceId: context.workspace.id, deletedAt: null } });
    if (!task) return NextResponse.json({ ok: false, message: "کار پیدا نشد." }, { status: 404 });
    await storeFile({
      workspaceId: context.workspace.id,
      uploaderId: session.user.id,
      purpose: "TASK_ATTACHMENT",
      filename: upload.name,
      mimeType: upload.type,
      bytes,
      taskId,
    });
    return NextResponse.redirect(new URL(`/w/${workspaceSlug}/tasks/${taskId}`, request.url));
  } catch (error) {
    const status = error instanceof AppError ? error.status : 500;
    const message = error instanceof AppError ? error.message : "بارگذاری انجام نشد.";
    return NextResponse.json({ ok: false, message }, { status });
  }
}
