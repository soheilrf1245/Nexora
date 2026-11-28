import { ROLE_LABELS, isSystemRole } from "@/config/permissions";
import { ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import { prisma } from "@/lib/db/prisma";
import type { WorkspaceContext } from "@/lib/auth/session";
import { recordActivity } from "@/services/activity";
import { recordAudit } from "@/services/audit";

export async function listMembers(workspaceId: string) {
  return prisma.workspaceMember.findMany({
    where: { workspaceId },
    include: {
      user: { select: { id: true, name: true, email: true, image: true } },
      role: true,
    },
    orderBy: { createdAt: "asc" },
  });
}

export async function updateMemberRole(
  context: WorkspaceContext,
  userId: string,
  roleKey: string,
  meta?: { ipAddress?: string | null },
) {
  if (!isSystemRole(roleKey) || roleKey === "OWNER") {
    throw new ValidationError("این نقش را نمی‌توان از این مسیر تعیین کرد.");
  }
  const member = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId: context.workspace.id, userId } },
    include: { role: true },
  });
  if (!member) throw new NotFoundError("عضو پیدا نشد.");
  if (member.role.key === "OWNER" || userId === context.workspace.ownerId) {
    throw new ForbiddenError("نقش مالک فقط با انتقال مالکیت تغییر می‌کند.");
  }
  const role = await prisma.role.findUniqueOrThrow({
    where: { workspaceId_key: { workspaceId: context.workspace.id, key: roleKey } },
  });
  await prisma.workspaceMember.update({ where: { id: member.id }, data: { roleId: role.id } });
  await recordActivity(prisma, {
    workspaceId: context.workspace.id,
    actorId: context.user.id,
    type: "role.changed",
    entityType: "member",
    entityId: userId,
    metadata: { title: ROLE_LABELS[roleKey] },
  });
  await recordAudit({
    workspaceId: context.workspace.id,
    actorId: context.user.id,
    action: "member.role_changed",
    entityType: "member",
    entityId: userId,
    metadata: { role: roleKey },
    ipAddress: meta?.ipAddress,
  });
}

export async function removeMember(context: WorkspaceContext, userId: string, meta?: { ipAddress?: string | null }) {
  if (userId === context.workspace.ownerId) throw new ForbiddenError("مالک فضای کاری را نمی‌توان حذف کرد.");
  const member = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId: context.workspace.id, userId } },
  });
  if (!member) throw new NotFoundError("عضو پیدا نشد.");
  await prisma.$transaction(async (tx) => {
    await tx.workspaceMember.delete({ where: { id: member.id } });
    await tx.projectMember.deleteMany({
      where: { userId, project: { workspaceId: context.workspace.id } },
    });
    await recordActivity(tx, {
      workspaceId: context.workspace.id,
      actorId: context.user.id,
      type: "member.removed",
      entityType: "member",
      entityId: userId,
      metadata: { title: context.workspace.name },
    });
  });
  await recordAudit({
    workspaceId: context.workspace.id,
    actorId: context.user.id,
    action: "member.removed",
    entityType: "member",
    entityId: userId,
    ipAddress: meta?.ipAddress,
  });
}
