import { ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import { prisma } from "@/lib/db/prisma";
import type { WorkspaceContext } from "@/lib/auth/session";
import { recordActivity } from "@/services/activity";
import { notifyUsers } from "@/services/notifications";

export async function addComment(
  context: WorkspaceContext,
  input: { taskId: string; body: string; parentId?: string | null; mentionIds?: string[] },
) {
  const task = await prisma.task.findFirst({
    where: { id: input.taskId, workspaceId: context.workspace.id, deletedAt: null },
  });
  if (!task) throw new NotFoundError("کار پیدا نشد.");
  const body = input.body.trim();
  if (body.length < 1 || body.length > 5000) throw new ValidationError("متن دیدگاه معتبر نیست.");
  const mentionIds = [...new Set(input.mentionIds ?? [])];
  if (mentionIds.length > 0) {
    const members = await prisma.workspaceMember.count({
      where: { workspaceId: context.workspace.id, userId: { in: mentionIds } },
    });
    if (members !== mentionIds.length) throw new ValidationError("فقط اعضای فضای کاری را می‌توان نام برد.");
  }
  const comment = await prisma.taskComment.create({
    data: {
      taskId: task.id,
      authorId: context.user.id,
      parentId: input.parentId,
      body,
      mentions: mentionIds.length ? { create: mentionIds.map((userId) => ({ userId })) } : undefined,
    },
  });
  await recordActivity(prisma, {
    workspaceId: context.workspace.id,
    actorId: context.user.id,
    type: "comment.added",
    entityType: "task",
    entityId: task.id,
    metadata: { title: task.title },
  });
  const recipients = [...mentionIds];
  if (task.assigneeId) recipients.push(task.assigneeId);
  await notifyUsers({
    userIds: recipients,
    workspaceId: context.workspace.id,
    type: mentionIds.length > 0 ? "MENTION" : "COMMENT",
    title: mentionIds.length > 0 ? "در یک دیدگاه نام شما آمده است" : "دیدگاه جدید",
    body: `${context.user.name}: ${body.slice(0, 140)}`,
    href: `/w/${context.workspace.slug}/tasks/${task.id}`,
    excludeUserId: context.user.id,
  });
  return comment;
}

export async function updateComment(context: WorkspaceContext, commentId: string, body: string) {
  const comment = await ownedComment(context, commentId);
  return prisma.taskComment.update({
    where: { id: comment.id },
    data: { body: body.trim(), editedAt: new Date() },
  });
}

export async function deleteComment(context: WorkspaceContext, commentId: string) {
  const comment = await prisma.taskComment.findFirst({
    where: { id: commentId, deletedAt: null, task: { workspaceId: context.workspace.id } },
  });
  if (!comment) throw new NotFoundError("دیدگاه پیدا نشد.");
  const canModerate = context.permissions.has("tasks.delete") || comment.authorId === context.user.id;
  if (!canModerate) throw new ForbiddenError("فقط نویسنده یا مدیر می‌تواند دیدگاه را حذف کند.");
  await prisma.taskComment.update({ where: { id: comment.id }, data: { deletedAt: new Date() } });
}

async function ownedComment(context: WorkspaceContext, commentId: string) {
  const comment = await prisma.taskComment.findFirst({
    where: { id: commentId, authorId: context.user.id, deletedAt: null, task: { workspaceId: context.workspace.id } },
  });
  if (!comment) throw new NotFoundError("دیدگاه پیدا نشد.");
  return comment;
}
