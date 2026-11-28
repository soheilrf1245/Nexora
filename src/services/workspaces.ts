import { PERMISSION_LABELS, ROLE_LABELS, ROLE_PERMISSIONS, SYSTEM_ROLES } from "@/config/permissions";
import { ConflictError, ForbiddenError, ValidationError } from "@/lib/errors";
import { prisma } from "@/lib/db/prisma";
import { isSlug } from "@/lib/utils";
import type { WorkspaceContext } from "@/lib/auth/session";
import { recordActivity } from "@/services/activity";
import { recordAudit } from "@/services/audit";
import { startFreeSubscription } from "@/services/billing";

export async function listWorkspaces(userId: string) {
  return prisma.workspaceMember.findMany({
    where: { userId, workspace: { deletedAt: null } },
    include: { workspace: true, role: true },
    orderBy: { createdAt: "asc" },
  });
}

export async function createWorkspace(userId: string, input: { name: string; slug: string; description?: string }) {
  if (!isSlug(input.slug)) throw new ValidationError("نشانی فضای کاری فقط می‌تواند با حروف کوچک انگلیسی، عدد و خط تیره باشد.");
  const existing = await prisma.workspace.findUnique({ where: { slug: input.slug } });
  if (existing && !existing.deletedAt) throw new ConflictError("این نشانی قبلاً استفاده شده است.");

  const workspace = await prisma.$transaction(async (tx) => {
    await tx.permission.createMany({
      data: Object.entries(PERMISSION_LABELS).map(([key, description]) => ({ key, description })),
      skipDuplicates: true,
    });
    const created = await tx.workspace.create({
      data: {
        name: input.name.trim(),
        slug: input.slug,
        description: input.description?.trim() || null,
        ownerId: userId,
      },
    });
    let ownerRoleId = "";
    for (const key of SYSTEM_ROLES) {
      const role = await tx.role.create({
        data: {
          workspaceId: created.id,
          key,
          name: ROLE_LABELS[key],
          description: ROLE_LABELS[key],
          isSystem: true,
        },
      });
      if (key === "OWNER") ownerRoleId = role.id;
      await tx.rolePermission.createMany({
        data: ROLE_PERMISSIONS[key].map((permissionKey) => ({ roleId: role.id, permissionKey })),
      });
    }
    await tx.workspaceMember.create({
      data: { workspaceId: created.id, userId, roleId: ownerRoleId },
    });
    await recordActivity(tx, {
      workspaceId: created.id,
      actorId: userId,
      type: "workspace.updated",
      entityType: "workspace",
      entityId: created.id,
      metadata: { title: created.name },
    });
    return created;
  });
  await startFreeSubscription(workspace.id);
  await recordAudit({
    workspaceId: workspace.id,
    actorId: userId,
    action: "workspace.created",
    entityType: "workspace",
    entityId: workspace.id,
  });
  return workspace;
}

export async function updateWorkspace(
  context: WorkspaceContext,
  input: { name?: string; description?: string | null; timezone?: string },
) {
  const workspace = await prisma.workspace.update({
    where: { id: context.workspace.id },
    data: {
      name: input.name?.trim(),
      description: input.description === undefined ? undefined : input.description?.trim() || null,
      timezone: input.timezone,
    },
  });
  await recordActivity(prisma, {
    workspaceId: workspace.id,
    actorId: context.user.id,
    type: "workspace.updated",
    entityType: "workspace",
    entityId: workspace.id,
    metadata: { title: workspace.name },
  });
  await recordAudit({
    workspaceId: workspace.id,
    actorId: context.user.id,
    action: "workspace.updated",
    entityType: "workspace",
    entityId: workspace.id,
  });
  return workspace;
}

export async function deleteWorkspace(context: WorkspaceContext) {
  if (context.roleKey !== "OWNER") throw new ForbiddenError("فقط مالک می‌تواند فضای کاری را حذف کند.");
  await prisma.workspace.update({
    where: { id: context.workspace.id },
    data: { deletedAt: new Date() },
  });
  await recordAudit({
    workspaceId: context.workspace.id,
    actorId: context.user.id,
    action: "workspace.deleted",
    entityType: "workspace",
    entityId: context.workspace.id,
  });
}

export async function transferOwnership(context: WorkspaceContext, nextOwnerUserId: string, meta?: { ipAddress?: string | null }) {
  if (context.user.id !== context.workspace.ownerId || context.roleKey !== "OWNER") {
    throw new ForbiddenError("فقط مالک فعلی می‌تواند مالکیت را منتقل کند.");
  }
  if (nextOwnerUserId === context.user.id) throw new ValidationError("مالکیت همین حالا برای شماست.");

  await prisma.$transaction(async (tx) => {
    const nextMember = await tx.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId: context.workspace.id, userId: nextOwnerUserId } },
      include: { role: true },
    });
    if (!nextMember) throw new ValidationError("کاربر انتخاب‌شده عضو این فضای کاری نیست.");
    const ownerRole = await tx.role.findUniqueOrThrow({
      where: { workspaceId_key: { workspaceId: context.workspace.id, key: "OWNER" } },
    });
    const adminRole = await tx.role.findUniqueOrThrow({
      where: { workspaceId_key: { workspaceId: context.workspace.id, key: "ADMIN" } },
    });
    await tx.workspace.update({
      where: { id: context.workspace.id },
      data: { ownerId: nextOwnerUserId },
    });
    await tx.workspaceMember.update({
      where: { id: nextMember.id },
      data: { roleId: ownerRole.id },
    });
    await tx.workspaceMember.update({
      where: { workspaceId_userId: { workspaceId: context.workspace.id, userId: context.user.id } },
      data: { roleId: adminRole.id },
    });
    await recordActivity(tx, {
      workspaceId: context.workspace.id,
      actorId: context.user.id,
      type: "workspace.ownership_transferred",
      entityType: "workspace",
      entityId: context.workspace.id,
      metadata: { title: context.workspace.name },
    });
  });
  await recordAudit({
    workspaceId: context.workspace.id,
    actorId: context.user.id,
    action: "workspace.ownership_transferred",
    entityType: "workspace",
    entityId: context.workspace.id,
    metadata: { nextOwnerUserId },
    ipAddress: meta?.ipAddress,
  });
}
