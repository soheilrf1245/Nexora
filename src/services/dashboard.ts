import { prisma } from "@/lib/db/prisma";

export async function getDashboard(workspaceId: string, userId: string) {
  const now = new Date();
  const since = new Date(now);
  since.setDate(since.getDate() - 13);
  since.setHours(0, 0, 0, 0);
  const open = { notIn: ["DONE" as const, "CANCELLED" as const] };

  const [
    projectCount,
    activeProjects,
    openTasks,
    completedTasks,
    overdueTasks,
    myOpenTasks,
    members,
    recentProjects,
    recentActivity,
    statusGroups,
    upcoming,
    completedRecent,
  ] = await Promise.all([
    prisma.project.count({ where: { workspaceId, deletedAt: null, status: { not: "ARCHIVED" } } }),
    prisma.project.count({ where: { workspaceId, deletedAt: null, status: "ACTIVE" } }),
    prisma.task.count({ where: { workspaceId, deletedAt: null, status: open } }),
    prisma.task.count({ where: { workspaceId, deletedAt: null, status: "DONE" } }),
    prisma.task.count({ where: { workspaceId, deletedAt: null, status: open, dueDate: { lt: now } } }),
    prisma.task.count({ where: { workspaceId, deletedAt: null, assigneeId: userId, status: open } }),
    prisma.workspaceMember.count({ where: { workspaceId } }),
    prisma.project.findMany({
      where: { workspaceId, deletedAt: null, status: { not: "ARCHIVED" } },
      orderBy: { updatedAt: "desc" },
      take: 5,
    }),
    prisma.activityLog.findMany({
      where: { workspaceId },
      include: { actor: { select: { id: true, name: true, image: true } } },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.task.groupBy({
      by: ["status"],
      where: { workspaceId, deletedAt: null },
      _count: { _all: true },
    }),
    prisma.task.findMany({
      where: { workspaceId, deletedAt: null, status: open, dueDate: { gte: now } },
      orderBy: { dueDate: "asc" },
      take: 6,
      include: { project: { select: { name: true } } },
    }),
    prisma.task.findMany({
      where: { workspaceId, deletedAt: null, status: "DONE", updatedAt: { gte: since } },
      select: { updatedAt: true },
    }),
  ]);

  const trend = new Map<string, number>();
  for (let index = 0; index < 14; index += 1) {
    const day = new Date(since);
    day.setDate(since.getDate() + index);
    trend.set(day.toISOString().slice(0, 10), 0);
  }
  for (const task of completedRecent) {
    const key = task.updatedAt.toISOString().slice(0, 10);
    if (trend.has(key)) trend.set(key, (trend.get(key) ?? 0) + 1);
  }

  return {
    projectCount,
    activeProjects,
    openTasks,
    completedTasks,
    overdueTasks,
    myOpenTasks,
    members,
    recentProjects,
    recentActivity,
    statusGroups: statusGroups.map((group) => ({ status: group.status, count: group._count._all })),
    upcoming,
    trend: [...trend.entries()].map(([date, count]) => ({ date, count })),
  };
}
