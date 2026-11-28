import type { Prisma, TaskPriority, TaskStatus } from "@/generated/prisma/client";

import { TASK_STATUS_LABELS } from "@/config/labels";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { prisma } from "@/lib/db/prisma";
import type { WorkspaceContext } from "@/lib/auth/session";
import { wouldCreateCycle } from "@/modules/tasks/cycle";
import { recordActivity } from "@/services/activity";
import { notifyUsers } from "@/services/notifications";

const taskInclude = {
  assignee: { select: { id: true, name: true, image: true, email: true } },
  reporter: { select: { id: true, name: true, image: true } },
  labels: { include: { label: true } },
  _count: { select: { comments: { where: { deletedAt: null } }, subtasks: { where: { deletedAt: null } } } },
} as const;

export type TaskFilters = {
  q?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  assigneeId?: string;
  labelId?: string;
  projectId?: string;
  due?: "overdue" | "upcoming" | "none";
  page?: number;
  pageSize?: number;
  sort?: "position" | "dueDate" | "updatedAt" | "priority" | "title";
  direction?: "asc" | "desc";
};

export async function listTasks(workspaceId: string, filters: TaskFilters = {}) {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 20));
  const where = taskWhere(workspaceId, filters);
  const sort = filters.sort ?? "updatedAt";
  const [items, total] = await Promise.all([
    prisma.task.findMany({
      where,
      include: taskInclude,
      orderBy: { [sort]: filters.direction ?? (sort === "title" ? "asc" : "desc") },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.task.count({ where }),
  ]);
  return { items, total, page, pageSize };
}

export async function listBoard(workspaceId: string, projectId: string) {
  const tasks = await prisma.task.findMany({
    where: { workspaceId, projectId, deletedAt: null, parentId: null },
    include: taskInclude,
    orderBy: [{ status: "asc" }, { position: "asc" }],
  });
  return Object.keys(TASK_STATUS_LABELS).map((status) => ({
    status: status as TaskStatus,
    tasks: tasks.filter((task) => task.status === status),
  }));
}

export async function getTask(workspaceId: string, taskId: string) {
  const task = await prisma.task.findFirst({
    where: { id: taskId, workspaceId, deletedAt: null },
    include: {
      ...taskInclude,
      project: { select: { id: true, name: true, color: true } },
      subtasks: {
        where: { deletedAt: null },
        include: taskInclude,
        orderBy: { position: "asc" },
      },
      checklists: { include: { items: { orderBy: { position: "asc" } } }, orderBy: { position: "asc" } },
      dependencies: { include: { dependsOn: { select: { id: true, title: true, status: true } } } },
      dependents: { include: { task: { select: { id: true, title: true, status: true } } } },
      attachments: { include: { file: true } },
      timeEntries: { include: { user: { select: { id: true, name: true } } }, orderBy: { loggedAt: "desc" } },
      comments: {
        where: { deletedAt: null },
        include: {
          author: { select: { id: true, name: true, image: true } },
          mentions: true,
          files: true,
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!task) throw new NotFoundError("کار پیدا نشد.");
  const loggedMinutes = task.timeEntries.reduce((sum, entry) => sum + entry.minutes, 0);
  return { ...task, loggedMinutes };
}

export async function createTask(
  context: WorkspaceContext,
  input: {
    projectId: string;
    title: string;
    description?: string;
    status?: TaskStatus;
    priority?: TaskPriority;
    assigneeId?: string | null;
    parentId?: string | null;
    startDate?: Date | null;
    dueDate?: Date | null;
    estimatedMinutes?: number | null;
    labelIds?: string[];
  },
) {
  await assertProject(context.workspace.id, input.projectId);
  if (input.parentId) await assertTask(context.workspace.id, input.parentId);
  if (input.assigneeId) await assertMember(context.workspace.id, input.assigneeId);
  const last = await prisma.task.findFirst({
    where: { projectId: input.projectId, status: input.status ?? "TODO", deletedAt: null },
    orderBy: { position: "desc" },
  });
  const task = await prisma.task.create({
    data: {
      workspaceId: context.workspace.id,
      projectId: input.projectId,
      parentId: input.parentId,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      status: input.status ?? "TODO",
      priority: input.priority ?? "MEDIUM",
      assigneeId: input.assigneeId,
      reporterId: context.user.id,
      startDate: input.startDate,
      dueDate: input.dueDate,
      estimatedMinutes: input.estimatedMinutes,
      position: (last?.position ?? -1) + 1,
      labels: input.labelIds?.length ? { create: input.labelIds.map((labelId) => ({ labelId })) } : undefined,
    },
  });
  await recordActivity(prisma, {
    workspaceId: context.workspace.id,
    actorId: context.user.id,
    type: "task.created",
    entityType: "task",
    entityId: task.id,
    metadata: { title: task.title },
  });
  if (task.assigneeId) {
    await notifyUsers({
      userIds: [task.assigneeId],
      workspaceId: context.workspace.id,
      type: "ASSIGNMENT",
      title: "کار جدیدی به شما سپرده شد",
      body: task.title,
      href: `/w/${context.workspace.slug}/tasks/${task.id}`,
      excludeUserId: context.user.id,
    });
  }
  return task;
}

export async function updateTask(
  context: WorkspaceContext,
  taskId: string,
  input: {
    title?: string;
    description?: string | null;
    status?: TaskStatus;
    priority?: TaskPriority;
    assigneeId?: string | null;
    startDate?: Date | null;
    dueDate?: Date | null;
    estimatedMinutes?: number | null;
    labelIds?: string[];
  },
) {
  const current = await assertTask(context.workspace.id, taskId);
  if (input.assigneeId) await assertMember(context.workspace.id, input.assigneeId);
  const task = await prisma.$transaction(async (tx) => {
    const updated = await tx.task.update({
      where: { id: taskId },
      data: {
        title: input.title?.trim(),
        description: input.description === undefined ? undefined : input.description?.trim() || null,
        status: input.status,
        priority: input.priority,
        assigneeId: input.assigneeId,
        startDate: input.startDate,
        dueDate: input.dueDate,
        estimatedMinutes: input.estimatedMinutes,
      },
    });
    if (input.labelIds) {
      await tx.taskLabel.deleteMany({ where: { taskId } });
      if (input.labelIds.length > 0) {
        const labels = await tx.label.findMany({
          where: { id: { in: input.labelIds }, workspaceId: context.workspace.id },
        });
        if (labels.length !== input.labelIds.length) throw new ValidationError("برچسب نامعتبر است.");
        await tx.taskLabel.createMany({ data: labels.map((label) => ({ taskId, labelId: label.id })) });
      }
    }
    return updated;
  });
  if (input.status && input.status !== current.status) {
    await recordActivity(prisma, {
      workspaceId: context.workspace.id,
      actorId: context.user.id,
      type: "task.status_changed",
      entityType: "task",
      entityId: task.id,
      metadata: { title: task.title, from: current.status, to: input.status },
    });
  } else {
    await recordActivity(prisma, {
      workspaceId: context.workspace.id,
      actorId: context.user.id,
      type: "task.updated",
      entityType: "task",
      entityId: task.id,
      metadata: { title: task.title },
    });
  }
  if (input.assigneeId !== undefined && input.assigneeId !== current.assigneeId) {
    await recordActivity(prisma, {
      workspaceId: context.workspace.id,
      actorId: context.user.id,
      type: "task.assignee_changed",
      entityType: "task",
      entityId: task.id,
      metadata: { title: task.title },
    });
    if (input.assigneeId) {
      await notifyUsers({
        userIds: [input.assigneeId],
        workspaceId: context.workspace.id,
        type: "ASSIGNMENT",
        title: "مسئولیت یک کار به شما داده شد",
        body: task.title,
        href: `/w/${context.workspace.slug}/tasks/${task.id}`,
        excludeUserId: context.user.id,
      });
    }
  }
  return task;
}

export async function moveTasks(
  context: WorkspaceContext,
  input: { projectId: string; status: TaskStatus; orderedIds: string[] },
) {
  const tasks = await prisma.task.findMany({
    where: { id: { in: input.orderedIds }, projectId: input.projectId, workspaceId: context.workspace.id, deletedAt: null },
  });
  if (tasks.length !== input.orderedIds.length) throw new ValidationError("چیدمان کارها معتبر نیست.");
  await prisma.$transaction(
    input.orderedIds.map((id, position) =>
      prisma.task.update({ where: { id }, data: { status: input.status, position } }),
    ),
  );
}

export async function bulkUpdateTasks(
  context: WorkspaceContext,
  input: { ids: string[]; status?: TaskStatus; assigneeId?: string | null; delete?: boolean },
) {
  if (input.ids.length === 0 || input.ids.length > 50) throw new ValidationError("تعداد کارها برای عملیات گروهی مجاز نیست.");
  const tasks = await prisma.task.findMany({
    where: { id: { in: input.ids }, workspaceId: context.workspace.id, deletedAt: null },
  });
  if (tasks.length !== input.ids.length) throw new NotFoundError("بعضی از کارها در این فضای کاری نیستند.");
  if (input.assigneeId) await assertMember(context.workspace.id, input.assigneeId);
  await prisma.task.updateMany({
    where: { id: { in: input.ids }, workspaceId: context.workspace.id },
    data: input.delete
      ? { deletedAt: new Date() }
      : { status: input.status, assigneeId: input.assigneeId },
  });
}

export async function deleteTask(context: WorkspaceContext, taskId: string) {
  await assertTask(context.workspace.id, taskId);
  await prisma.task.update({ where: { id: taskId }, data: { deletedAt: new Date() } });
}

export async function addDependency(context: WorkspaceContext, taskId: string, dependsOnId: string) {
  const task = await assertTask(context.workspace.id, taskId);
  const dependency = await assertTask(context.workspace.id, dependsOnId);
  if (task.projectId !== dependency.projectId) throw new ValidationError("وابستگی فقط داخل همان پروژه مجاز است.");
  const edges = await prisma.taskDependency.findMany({
    where: { task: { projectId: task.projectId, deletedAt: null } },
    select: { taskId: true, dependsOnId: true },
  });
  if (wouldCreateCycle(edges, taskId, dependsOnId)) {
    throw new ValidationError("این وابستگی یک چرخه ایجاد می‌کند.");
  }
  await prisma.taskDependency.create({ data: { taskId, dependsOnId } });
}

export async function removeDependency(context: WorkspaceContext, taskId: string, dependsOnId: string) {
  await assertTask(context.workspace.id, taskId);
  await prisma.taskDependency.deleteMany({ where: { taskId, dependsOnId } });
}

export async function addChecklist(context: WorkspaceContext, taskId: string, title: string) {
  await assertTask(context.workspace.id, taskId);
  return prisma.taskChecklist.create({ data: { taskId, title: title.trim() } });
}

export async function addChecklistItem(context: WorkspaceContext, checklistId: string, title: string) {
  const checklist = await prisma.taskChecklist.findFirst({
    where: { id: checklistId, task: { workspaceId: context.workspace.id, deletedAt: null } },
  });
  if (!checklist) throw new NotFoundError("چک‌لیست پیدا نشد.");
  return prisma.taskChecklistItem.create({ data: { checklistId, title: title.trim() } });
}

export async function toggleChecklistItem(context: WorkspaceContext, itemId: string, isDone: boolean) {
  const item = await prisma.taskChecklistItem.findFirst({
    where: { id: itemId, checklist: { task: { workspaceId: context.workspace.id, deletedAt: null } } },
  });
  if (!item) throw new NotFoundError("مورد چک‌لیست پیدا نشد.");
  return prisma.taskChecklistItem.update({ where: { id: itemId }, data: { isDone } });
}

export async function logTime(context: WorkspaceContext, taskId: string, minutes: number, note?: string) {
  await assertTask(context.workspace.id, taskId);
  if (minutes < 1 || minutes > 24 * 60) throw new ValidationError("زمان ثبت‌شده باید بین ۱ دقیقه و ۲۴ ساعت باشد.");
  return prisma.taskTimeEntry.create({
    data: { taskId, userId: context.user.id, minutes, note: note?.trim() || null },
  });
}

export async function ensureLabel(workspaceId: string, name: string, color: string) {
  return prisma.label.upsert({
    where: { workspaceId_name: { workspaceId, name: name.trim() } },
    update: { color },
    create: { workspaceId, name: name.trim(), color },
  });
}

export async function listLabels(workspaceId: string) {
  return prisma.label.findMany({ where: { workspaceId }, orderBy: { name: "asc" } });
}

export async function myTasks(userId: string, workspaceId: string) {
  const now = new Date();
  const base = { workspaceId, assigneeId: userId, deletedAt: null, parentId: null };
  const [due, overdue, completed] = await Promise.all([
    prisma.task.findMany({
      where: { ...base, status: { notIn: ["DONE", "CANCELLED"] }, dueDate: { gte: now } },
      include: taskInclude,
      orderBy: { dueDate: "asc" },
      take: 30,
    }),
    prisma.task.findMany({
      where: { ...base, status: { notIn: ["DONE", "CANCELLED"] }, dueDate: { lt: now } },
      include: taskInclude,
      orderBy: { dueDate: "asc" },
      take: 30,
    }),
    prisma.task.findMany({
      where: { ...base, status: "DONE" },
      include: taskInclude,
      orderBy: { updatedAt: "desc" },
      take: 30,
    }),
  ]);
  return { due, overdue, completed };
}

function taskWhere(workspaceId: string, filters: TaskFilters): Prisma.TaskWhereInput {
  const now = new Date();
  return {
    workspaceId,
    deletedAt: null,
    projectId: filters.projectId,
    status: filters.status,
    priority: filters.priority,
    assigneeId: filters.assigneeId,
    labels: filters.labelId ? { some: { labelId: filters.labelId } } : undefined,
    dueDate:
      filters.due === "overdue"
        ? { lt: now }
        : filters.due === "upcoming"
          ? { gte: now, lte: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000) }
          : filters.due === "none"
            ? null
            : undefined,
    OR: filters.q
      ? [{ title: { contains: filters.q } }, { description: { contains: filters.q } }]
      : undefined,
  };
}

async function assertProject(workspaceId: string, projectId: string) {
  const project = await prisma.project.findFirst({ where: { id: projectId, workspaceId, deletedAt: null } });
  if (!project) throw new NotFoundError("پروژه پیدا نشد.");
  return project;
}

async function assertTask(workspaceId: string, taskId: string) {
  const task = await prisma.task.findFirst({ where: { id: taskId, workspaceId, deletedAt: null } });
  if (!task) throw new NotFoundError("کار پیدا نشد.");
  return task;
}

async function assertMember(workspaceId: string, userId: string) {
  const member = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId } },
  });
  if (!member) throw new ValidationError("کاربر عضو این فضای کاری نیست.");
}
