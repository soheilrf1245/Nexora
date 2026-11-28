import type { NotificationType, Prisma } from "@/generated/prisma/client";

import { prisma } from "@/lib/db/prisma";
import { logger } from "@/lib/logger";
import { readyRedis } from "@/lib/redis";

export async function notifyUsers(input: {
  userIds: string[];
  workspaceId?: string | null;
  type: NotificationType;
  title: string;
  body: string;
  href?: string | null;
  excludeUserId?: string | null;
}) {
  const ids = [...new Set(input.userIds.filter((id) => id && id !== input.excludeUserId))];
  if (ids.length === 0) return;

  const preferences = await prisma.notificationPreference.findMany({ where: { userId: { in: ids } } });
  const blocked = new Set(
    preferences
      .filter((preference) => !allowsInApp(preference, input.type))
      .map((preference) => preference.userId),
  );
  const recipients = ids.filter((id) => !blocked.has(id));
  if (recipients.length === 0) return;

  await prisma.notification.createMany({
    data: recipients.map((userId) => ({
      userId,
      workspaceId: input.workspaceId ?? null,
      type: input.type,
      title: input.title,
      body: input.body,
      href: input.href ?? null,
    })),
  });

  const redis = await readyRedis();
  if (!redis) return;
  await Promise.all(
    recipients.map(async (userId) => {
      try {
        await redis.publish(
          `user:${userId}:notifications`,
          JSON.stringify({ type: input.type, title: input.title, href: input.href ?? null }),
        );
      } catch (error) {
        logger.warn({ err: error }, "notification publish failed");
      }
    }),
  );
}

function allowsInApp(
  preference: {
    inAppInvitations: boolean;
    inAppAssignments: boolean;
    inAppMentions: boolean;
    inAppComments: boolean;
    inAppDeadlines: boolean;
    inAppWorkspace: boolean;
  },
  type: NotificationType,
) {
  switch (type) {
    case "INVITATION":
      return preference.inAppInvitations;
    case "ASSIGNMENT":
      return preference.inAppAssignments;
    case "MENTION":
      return preference.inAppMentions;
    case "COMMENT":
      return preference.inAppComments;
    case "DEADLINE":
      return preference.inAppDeadlines;
    default:
      return preference.inAppWorkspace;
  }
}

export async function listNotifications(userId: string, page: number, pageSize: number) {
  const where: Prisma.NotificationWhereInput = { userId };
  const [items, total, unread] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId, readAt: null } }),
  ]);
  return { items, total, unread };
}

export async function markNotificationRead(userId: string, id: string) {
  await prisma.notification.updateMany({
    where: { id, userId, readAt: null },
    data: { readAt: new Date() },
  });
}

export async function markAllNotificationsRead(userId: string) {
  await prisma.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  });
}

export async function deleteNotification(userId: string, id: string) {
  await prisma.notification.deleteMany({ where: { id, userId } });
}
