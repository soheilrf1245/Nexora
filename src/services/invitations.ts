import { ROLE_LABELS, isSystemRole } from "@/config/permissions";
import { getEnv } from "@/config/env";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import { prisma } from "@/lib/db/prisma";
import { enqueueEmail } from "@/lib/jobs";
import { renderEmail } from "@/lib/mailer";
import { createOpaqueToken, hashToken } from "@/lib/utils";
import type { WorkspaceContext } from "@/lib/auth/session";
import { recordActivity } from "@/services/activity";
import { recordAudit } from "@/services/audit";
import { assertCapacity } from "@/services/billing";
import { notifyUsers } from "@/services/notifications";

const INVITE_DAYS = 7;

export async function listInvitations(workspaceId: string) {
  const invitations = await prisma.workspaceInvitation.findMany({
    where: { workspaceId },
    include: { role: true, invitedBy: { select: { id: true, name: true, email: true } } },
    orderBy: { createdAt: "desc" },
  });
  const now = new Date();
  return invitations.map((invitation) => ({
    ...invitation,
    status: invitation.status === "PENDING" && invitation.expiresAt < now ? "EXPIRED" : invitation.status,
  }));
}

export async function inviteMember(
  context: WorkspaceContext,
  input: { email: string; roleKey: string },
  meta?: { ipAddress?: string | null },
) {
  const email = input.email.trim().toLowerCase();
  if (!isSystemRole(input.roleKey) || input.roleKey === "OWNER") {
    throw new ValidationError("نقش انتخاب‌شده برای دعوت مجاز نیست.");
  }
  const existingMember = await prisma.workspaceMember.findFirst({
    where: { workspaceId: context.workspace.id, user: { email } },
  });
  if (existingMember) throw new ConflictError("این ایمیل همین حالا عضو فضای کاری است.");
  const pending = await prisma.workspaceInvitation.findFirst({
    where: { workspaceId: context.workspace.id, email, status: "PENDING", expiresAt: { gt: new Date() } },
  });
  if (pending) throw new ConflictError("دعوت فعالی برای این ایمیل وجود دارد.");

  await assertCapacity(context.workspace.id, "members", 1);
  const role = await prisma.role.findUnique({
    where: { workspaceId_key: { workspaceId: context.workspace.id, key: input.roleKey } },
  });
  if (!role) throw new ValidationError("نقش پیدا نشد.");

  const { token, tokenHash } = createOpaqueToken();
  const expiresAt = new Date(Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000);
  const invitation = await prisma.workspaceInvitation.create({
    data: {
      workspaceId: context.workspace.id,
      email,
      roleId: role.id,
      tokenHash,
      expiresAt,
      invitedById: context.user.id,
    },
  });
  const url = `${getEnv().APP_URL}/invite/${token}`;
  const rendered = renderEmail(
    `دعوت به ${context.workspace.name}`,
    `${context.user.name} شما را با نقش ${ROLE_LABELS[input.roleKey]} به فضای کاری «${context.workspace.name}» دعوت کرده است.`,
    { href: url, label: "مشاهده دعوت" },
  );
  await enqueueEmail({ to: email, subject: `دعوت به ${context.workspace.name}`, ...rendered });
  await recordActivity(prisma, {
    workspaceId: context.workspace.id,
    actorId: context.user.id,
    type: "member.invited",
    entityType: "invitation",
    entityId: invitation.id,
    metadata: { title: context.workspace.name },
  });
  await recordAudit({
    workspaceId: context.workspace.id,
    actorId: context.user.id,
    action: "member.invited",
    entityType: "invitation",
    entityId: invitation.id,
    metadata: { email, role: input.roleKey },
    ipAddress: meta?.ipAddress,
  });
  const user = await prisma.user.findUnique({ where: { email } });
  if (user) {
    await notifyUsers({
      userIds: [user.id],
      workspaceId: context.workspace.id,
      type: "INVITATION",
      title: "دعوت جدید",
      body: `به فضای کاری «${context.workspace.name}» دعوت شده‌اید.`,
      href: `/invite/${token}`,
    });
  }
  return { id: invitation.id, expiresAt, token };
}

export async function resendInvitation(context: WorkspaceContext, invitationId: string) {
  const current = await prisma.workspaceInvitation.findFirst({
    where: { id: invitationId, workspaceId: context.workspace.id },
  });
  if (!current || (current.status !== "PENDING" && current.status !== "EXPIRED")) {
    throw new NotFoundError("دعوت قابل ارسال دوباره نیست.");
  }
  const { token, tokenHash } = createOpaqueToken();
  const expiresAt = new Date(Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000);
  await prisma.workspaceInvitation.update({
    where: { id: current.id },
    data: { tokenHash, expiresAt, status: "PENDING" },
  });
  const url = `${getEnv().APP_URL}/invite/${token}`;
  const rendered = renderEmail("دعوت دوباره به Nexora", `دعوت شما به «${context.workspace.name}» دوباره ارسال شد.`, {
    href: url,
    label: "مشاهده دعوت",
  });
  await enqueueEmail({ to: current.email, subject: `دعوت به ${context.workspace.name}`, ...rendered });
}

export async function cancelInvitation(context: WorkspaceContext, invitationId: string) {
  const result = await prisma.workspaceInvitation.updateMany({
    where: { id: invitationId, workspaceId: context.workspace.id, status: "PENDING" },
    data: { status: "CANCELLED", respondedAt: new Date() },
  });
  if (result.count === 0) throw new NotFoundError("دعوت بازی برای لغو پیدا نشد.");
}

export async function previewInvitation(token: string) {
  const invitation = await findByToken(token);
  return {
    workspaceName: invitation.workspace.name,
    workspaceSlug: invitation.workspace.slug,
    email: invitation.email,
    roleName: invitation.role.name,
    expired: invitation.expiresAt < new Date() || invitation.status !== "PENDING",
    status: invitation.status,
  };
}

export async function acceptInvitation(token: string, user: { id: string; email: string }) {
  const tokenHash = hashToken(token);
  return prisma.$transaction(async (tx) => {
    const invitation = await tx.workspaceInvitation.findUnique({
      where: { tokenHash },
      include: { workspace: true, role: true },
    });
    if (!invitation || invitation.workspace.deletedAt) throw new NotFoundError("دعوت معتبر نیست.");
    if (invitation.status !== "PENDING") throw new ConflictError("این دعوت قبلاً استفاده شده است.");
    if (invitation.expiresAt < new Date()) {
      await tx.workspaceInvitation.update({ where: { id: invitation.id }, data: { status: "EXPIRED" } });
      throw new ValidationError("مهلت این دعوت تمام شده است.");
    }
    if (invitation.email.toLowerCase() !== user.email.toLowerCase()) {
      throw new ForbiddenError("این دعوت برای ایمیل حساب شما صادر نشده است.");
    }
    const existing = await tx.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId: invitation.workspaceId, userId: user.id } },
    });
    if (!existing) {
      await tx.workspaceMember.create({
        data: { workspaceId: invitation.workspaceId, userId: user.id, roleId: invitation.roleId },
      });
    }
    await tx.workspaceInvitation.update({
      where: { id: invitation.id },
      data: { status: "ACCEPTED", acceptedById: user.id, respondedAt: new Date() },
    });
    await recordActivity(tx, {
      workspaceId: invitation.workspaceId,
      actorId: user.id,
      type: "member.joined",
      entityType: "workspace",
      entityId: invitation.workspaceId,
      metadata: { title: invitation.workspace.name },
    });
    return { slug: invitation.workspace.slug, alreadyMember: Boolean(existing) };
  });
}

export async function rejectInvitation(token: string, user: { id: string; email: string }) {
  const invitation = await findByToken(token);
  if (invitation.email.toLowerCase() !== user.email.toLowerCase()) {
    throw new ForbiddenError("این دعوت برای ایمیل حساب شما صادر نشده است.");
  }
  if (invitation.status !== "PENDING") throw new ConflictError("این دعوت دیگر در انتظار پاسخ نیست.");
  await prisma.workspaceInvitation.update({
    where: { id: invitation.id },
    data: { status: "REJECTED", respondedAt: new Date() },
  });
}

async function findByToken(token: string) {
  const invitation = await prisma.workspaceInvitation.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { workspace: true, role: true },
  });
  if (!invitation) throw new NotFoundError("دعوت پیدا نشد.");
  return invitation;
}
