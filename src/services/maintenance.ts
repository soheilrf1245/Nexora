import { prisma } from "@/lib/db/prisma";
import { enqueueEmail } from "@/lib/jobs";
import { renderEmail } from "@/lib/mailer";
import { getEnv } from "@/config/env";
import { cleanupAbandonedFiles } from "@/services/files";
import { notifyUsers } from "@/services/notifications";

export async function sendDeadlineReminders() {
  const now = new Date();
  const soon = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const tasks = await prisma.task.findMany({
    where: {
      deletedAt: null,
      assigneeId: { not: null },
      status: { notIn: ["DONE", "CANCELLED"] },
      dueDate: { gte: now, lte: soon },
    },
    include: { assignee: true, workspace: true },
    take: 200,
  });
  for (const task of tasks) {
    if (!task.assigneeId || !task.assignee) continue;
    const recent = await prisma.notification.findFirst({
      where: {
        userId: task.assigneeId,
        type: "DEADLINE",
        href: { contains: task.id },
        createdAt: { gte: new Date(now.getTime() - 20 * 60 * 60 * 1000) },
      },
    });
    if (recent) continue;
    const href = `/w/${task.workspace.slug}/tasks/${task.id}`;
    await notifyUsers({
      userIds: [task.assigneeId],
      workspaceId: task.workspaceId,
      type: "DEADLINE",
      title: "موعد کار نزدیک است",
      body: task.title,
      href,
    });
    const preference = await prisma.notificationPreference.findUnique({ where: { userId: task.assigneeId } });
    if (preference && !preference.emailDeadlines) continue;
    const rendered = renderEmail("یادآوری موعد", `موعد «${task.title}» در ۲۴ ساعت آینده است.`, {
      href: `${getEnv().APP_URL}${href}`,
      label: "مشاهده کار",
    });
    await enqueueEmail({ to: task.assignee.email, subject: "یادآوری موعد کار", ...rendered });
  }
}

export async function expireInvitations() {
  await prisma.workspaceInvitation.updateMany({
    where: { status: "PENDING", expiresAt: { lt: new Date() } },
    data: { status: "EXPIRED" },
  });
}

export async function runCleanup() {
  await expireInvitations();
  await cleanupAbandonedFiles();
}
