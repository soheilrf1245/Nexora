import { verifyPassword } from "better-auth/crypto";

import { ForbiddenError, ValidationError } from "@/lib/errors";
import { prisma } from "@/lib/db/prisma";
import { recordAudit } from "@/services/audit";

export async function updateProfile(
  userId: string,
  input: { name?: string; bio?: string | null; timezone?: string; theme?: string },
) {
  return prisma.user.update({
    where: { id: userId },
    data: {
      name: input.name?.trim(),
      bio: input.bio === undefined ? undefined : input.bio?.trim() || null,
      timezone: input.timezone,
      theme: input.theme,
      image: undefined,
    },
  });
}

export async function setAvatar(userId: string, image: string | null) {
  return prisma.user.update({ where: { id: userId }, data: { image } });
}

export async function getNotificationPreferences(userId: string) {
  return prisma.notificationPreference.upsert({
    where: { userId },
    update: {},
    create: { userId },
  });
}

export async function updateNotificationPreferences(
  userId: string,
  input: Partial<{
    emailInvitations: boolean;
    emailAssignments: boolean;
    emailMentions: boolean;
    emailComments: boolean;
    emailDeadlines: boolean;
    inAppInvitations: boolean;
    inAppAssignments: boolean;
    inAppMentions: boolean;
    inAppComments: boolean;
    inAppDeadlines: boolean;
    inAppWorkspace: boolean;
  }>,
) {
  return prisma.notificationPreference.upsert({
    where: { userId },
    update: input,
    create: { userId, ...input },
  });
}

export async function deleteOwnAccount(userId: string, password: string, meta?: { ipAddress?: string | null }) {
  const account = await prisma.account.findFirst({ where: { userId, providerId: "credential" } });
  if (!account?.password) throw new ValidationError("حذف حساب برای این روش ورود با تأیید رمز عبور ممکن است.");
  const valid = await verifyPassword({ hash: account.password, password });
  if (!valid) throw new ValidationError("رمز عبور درست نیست.");

  const owned = await prisma.workspace.findMany({
    where: { ownerId: userId, deletedAt: null },
    include: { _count: { select: { members: true } } },
  });
  const blocking = owned.find((workspace) => workspace._count.members > 1);
  if (blocking) {
    throw new ForbiddenError(`قبل از حذف حساب، مالکیت «${blocking.name}» را منتقل کنید.`);
  }

  await prisma.$transaction(async (tx) => {
    if (owned.length > 0) {
      await tx.workspace.updateMany({
        where: { id: { in: owned.map((workspace) => workspace.id) } },
        data: { deletedAt: new Date() },
      });
    }
    await tx.session.deleteMany({ where: { userId } });
    await tx.account.deleteMany({ where: { userId } });
    await tx.workspaceMember.deleteMany({ where: { userId } });
    await tx.user.update({
      where: { id: userId },
      data: {
        name: "کاربر حذف‌شده",
        email: `deleted-${userId}@invalid.nexora`,
        image: null,
        bio: null,
        deletedAt: new Date(),
        emailVerified: false,
      },
    });
  });
  await recordAudit({
    actorId: userId,
    action: "auth.account_deleted",
    entityType: "user",
    entityId: userId,
    ipAddress: meta?.ipAddress,
  });
}
