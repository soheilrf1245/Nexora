import { PROJECT_TEMPLATES } from "@/config/labels";
import type { ProjectStatus } from "@/generated/prisma/client";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { prisma } from "@/lib/db/prisma";
import type { WorkspaceContext } from "@/lib/auth/session";
import { recordActivity } from "@/services/activity";
import { recordAudit } from "@/services/audit";
import { assertCapacity } from "@/services/billing";

const projectInclude = {
  owner: { select: { id: true, name: true, image: true } },
  _count: { select: { tasks: { where: { deletedAt: null } } } },
} as const;

export async function listProjects(workspaceId: string, filters?: { status?: ProjectStatus; q?: string; archived?: boolean }) {
  return prisma.project.findMany({
    where: {
      workspaceId,
      deletedAt: null,
      status: filters?.archived ? "ARCHIVED" : filters?.status,
      ...(filters?.archived ? {} : filters?.status ? {} : { status: { not: "ARCHIVED" } }),
      ...(filters?.q
        ? { OR: [{ name: { contains: filters.q } }, { description: { contains: filters.q } }] }
        : {}),
    },
    include: projectInclude,
    orderBy: { updatedAt: "desc" },
  });
}

export async function getProject(workspaceId: string, projectId: string) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, workspaceId, deletedAt: null },
    include: {
      ...projectInclude,
      members: { include: { user: { select: { id: true, name: true, email: true, image: true } } } },
    },
  });
  if (!project) throw new NotFoundError("پروژه پیدا نشد.");
  const [openTasks, doneTasks] = await Promise.all([
    prisma.task.count({ where: { projectId, deletedAt: null, status: { notIn: ["DONE", "CANCELLED"] } } }),
    prisma.task.count({ where: { projectId, deletedAt: null, status: "DONE" } }),
  ]);
  const total = openTasks + doneTasks;
  return { ...project, progress: total === 0 ? 0 : Math.round((doneTasks / total) * 100), openTasks, doneTasks };
}

export async function createProject(
  context: WorkspaceContext,
  input: {
    name: string;
    description?: string;
    color?: string;
    icon?: string;
    deadline?: Date | null;
    template?: keyof typeof PROJECT_TEMPLATES;
    memberIds?: string[];
  },
) {
  await assertCapacity(context.workspace.id, "projects");
  const template = PROJECT_TEMPLATES[input.template ?? "blank"];
  const project = await prisma.$transaction(async (tx) => {
    const created = await tx.project.create({
      data: {
        workspaceId: context.workspace.id,
        name: input.name.trim(),
        description: input.description?.trim() || null,
        color: input.color || "#0f766e",
        icon: input.icon || "folder",
        ownerId: context.user.id,
        deadline: input.deadline,
        status: "PLANNING",
      },
    });
    const memberIds = [...new Set([context.user.id, ...(input.memberIds ?? [])])];
    const members = await tx.workspaceMember.findMany({
      where: { workspaceId: context.workspace.id, userId: { in: memberIds } },
    });
    if (members.length !== memberIds.length) throw new ValidationError("بعضی از اعضا در این فضای کاری نیستند.");
    await tx.projectMember.createMany({
      data: members.map((member) => ({
        projectId: created.id,
        userId: member.userId,
        role: member.userId === context.user.id ? "LEAD" : "CONTRIBUTOR",
      })),
    });
    if (template.tasks.length > 0) {
      await tx.task.createMany({
        data: template.tasks.map((task, index) => ({
          workspaceId: context.workspace.id,
          projectId: created.id,
          title: task.title,
          status: task.status,
          reporterId: context.user.id,
          position: index,
        })),
      });
    }
    await recordActivity(tx, {
      workspaceId: context.workspace.id,
      actorId: context.user.id,
      type: "project.created",
      entityType: "project",
      entityId: created.id,
      metadata: { title: created.name },
    });
    return created;
  });
  await recordAudit({
    workspaceId: context.workspace.id,
    actorId: context.user.id,
    action: "project.created",
    entityType: "project",
    entityId: project.id,
  });
  return project;
}

export async function updateProject(
  context: WorkspaceContext,
  projectId: string,
  input: {
    name?: string;
    description?: string | null;
    color?: string;
    icon?: string;
    status?: ProjectStatus;
    deadline?: Date | null;
    ownerId?: string;
  },
) {
  await getProject(context.workspace.id, projectId);
  if (input.ownerId) {
    const member = await prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId: context.workspace.id, userId: input.ownerId } },
    });
    if (!member) throw new ValidationError("مالک پروژه باید عضو فضای کاری باشد.");
  }
  const project = await prisma.project.update({
    where: { id: projectId },
    data: {
      name: input.name?.trim(),
      description: input.description === undefined ? undefined : input.description?.trim() || null,
      color: input.color,
      icon: input.icon,
      status: input.status,
      deadline: input.deadline,
      ownerId: input.ownerId,
      archivedAt: input.status === "ARCHIVED" ? new Date() : input.status ? null : undefined,
    },
  });
  await recordActivity(prisma, {
    workspaceId: context.workspace.id,
    actorId: context.user.id,
    type: "project.updated",
    entityType: "project",
    entityId: project.id,
    metadata: { title: project.name },
  });
  await recordAudit({
    workspaceId: context.workspace.id,
    actorId: context.user.id,
    action: "project.updated",
    entityType: "project",
    entityId: project.id,
  });
  return project;
}

export async function deleteProject(context: WorkspaceContext, projectId: string) {
  await getProject(context.workspace.id, projectId);
  await prisma.project.update({ where: { id: projectId }, data: { deletedAt: new Date() } });
  await recordAudit({
    workspaceId: context.workspace.id,
    actorId: context.user.id,
    action: "project.deleted",
    entityType: "project",
    entityId: projectId,
  });
}

export async function duplicateProject(context: WorkspaceContext, projectId: string) {
  await assertCapacity(context.workspace.id, "projects");
  const source = await prisma.project.findFirst({
    where: { id: projectId, workspaceId: context.workspace.id, deletedAt: null },
    include: {
      members: true,
      tasks: {
        where: { deletedAt: null },
        include: { checklists: { include: { items: true } }, labels: true, dependencies: true },
      },
    },
  });
  if (!source) throw new NotFoundError("پروژه پیدا نشد.");
  return prisma.$transaction(async (tx) => {
    const copy = await tx.project.create({
      data: {
        workspaceId: source.workspaceId,
        name: `${source.name} (کپی)`,
        description: source.description,
        color: source.color,
        icon: source.icon,
        status: "PLANNING",
        ownerId: context.user.id,
        deadline: source.deadline,
      },
    });
    await tx.projectMember.createMany({
      data: source.members.map((member) => ({ projectId: copy.id, userId: member.userId, role: member.role })),
    });
    const idMap = new Map<string, string>();
    for (const task of source.tasks) {
      const created = await tx.task.create({
        data: {
          workspaceId: source.workspaceId,
          projectId: copy.id,
          title: task.title,
          description: task.description,
          status: task.status,
          priority: task.priority,
          assigneeId: task.assigneeId,
          reporterId: context.user.id,
          startDate: task.startDate,
          dueDate: task.dueDate,
          estimatedMinutes: task.estimatedMinutes,
          position: task.position,
        },
      });
      idMap.set(task.id, created.id);
      for (const checklist of task.checklists) {
        const list = await tx.taskChecklist.create({
          data: { taskId: created.id, title: checklist.title, position: checklist.position },
        });
        if (checklist.items.length > 0) {
          await tx.taskChecklistItem.createMany({
            data: checklist.items.map((item) => ({
              checklistId: list.id,
              title: item.title,
              isDone: item.isDone,
              position: item.position,
            })),
          });
        }
      }
      if (task.labels.length > 0) {
        await tx.taskLabel.createMany({
          data: task.labels.map((label) => ({ taskId: created.id, labelId: label.labelId })),
        });
      }
    }
    for (const task of source.tasks) {
      const newId = idMap.get(task.id);
      if (!newId) continue;
      if (task.parentId && idMap.get(task.parentId)) {
        await tx.task.update({ where: { id: newId }, data: { parentId: idMap.get(task.parentId) } });
      }
      for (const dependency of task.dependencies) {
        const dependsOnId = idMap.get(dependency.dependsOnId);
        if (dependsOnId) {
          await tx.taskDependency.create({ data: { taskId: newId, dependsOnId } });
        }
      }
    }
    return copy;
  });
}

export async function setProjectMembers(context: WorkspaceContext, projectId: string, userIds: string[]) {
  await getProject(context.workspace.id, projectId);
  const uniqueIds = [...new Set(userIds)];
  const members = await prisma.workspaceMember.findMany({
    where: { workspaceId: context.workspace.id, userId: { in: uniqueIds } },
  });
  if (members.length !== uniqueIds.length) throw new ValidationError("فقط اعضای فضای کاری را می‌توان به پروژه افزود.");
  await prisma.$transaction(async (tx) => {
    await tx.projectMember.deleteMany({ where: { projectId } });
    await tx.projectMember.createMany({
      data: uniqueIds.map((userId) => ({
        projectId,
        userId,
        role: userId === context.user.id ? "LEAD" : "CONTRIBUTOR",
      })),
    });
  });
}
