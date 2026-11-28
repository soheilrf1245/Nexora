"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { PERMISSIONS } from "@/config/permissions";
import { PROJECT_TEMPLATES, TASK_STATUSES } from "@/config/labels";
import { fail, type ActionResult } from "@/lib/action";
import { assertPermission, requireWorkspace } from "@/lib/auth/session";
import { jalaliToUtcEndOfDay } from "@/lib/jalali";
import { addComment, deleteComment, updateComment } from "@/services/comments";
import { createProject, deleteProject, duplicateProject, setProjectMembers, updateProject } from "@/services/projects";
import {
  addChecklist,
  addChecklistItem,
  addDependency,
  bulkUpdateTasks,
  createTask,
  deleteTask,
  logTime,
  moveTasks,
  removeDependency,
  toggleChecklistItem,
  updateTask,
  ensureLabel,
} from "@/services/tasks";
import { confirmDemoPlan, createCheckout, scheduleCancellation } from "@/services/payments";
import { requestMeta } from "@/lib/auth/session";

function dateFromForm(value: FormDataEntryValue | null, timeZone: string) {
  const raw = String(value ?? "");
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (!match) return null;
  return jalaliToUtcEndOfDay(Number(match[1]), Number(match[2]), Number(match[3]), timeZone);
}

export async function createProjectAction(slug: string, formData: FormData): Promise<ActionResult> {
  try {
    const context = await requireWorkspace(slug);
    assertPermission(context, PERMISSIONS.PROJECTS_CREATE);
    const template = String(formData.get("template") ?? "blank");
    const project = await createProject(context, {
      name: String(formData.get("name") ?? ""),
      description: String(formData.get("description") ?? ""),
      color: String(formData.get("color") ?? "#0f766e"),
      deadline: dateFromForm(formData.get("deadline"), context.workspace.timezone),
      template: template in PROJECT_TEMPLATES ? (template as keyof typeof PROJECT_TEMPLATES) : "blank",
    });
    redirect(`/w/${slug}/projects/${project.id}`);
  } catch (error) {
    return fail(error);
  }
}

export async function updateProjectAction(slug: string, projectId: string, formData: FormData): Promise<ActionResult> {
  try {
    const context = await requireWorkspace(slug);
    assertPermission(context, PERMISSIONS.PROJECTS_UPDATE);
    const status = String(formData.get("status") ?? "ACTIVE");
    await updateProject(context, projectId, {
      name: String(formData.get("name") ?? ""),
      description: String(formData.get("description") ?? ""),
      color: String(formData.get("color") ?? "#0f766e"),
      status: status as "PLANNING" | "ACTIVE" | "ON_HOLD" | "COMPLETED" | "ARCHIVED",
      deadline: dateFromForm(formData.get("deadline"), context.workspace.timezone),
    });
    revalidatePath(`/w/${slug}/projects/${projectId}`);
    return { ok: true, message: "پروژه ذخیره شد." };
  } catch (error) {
    return fail(error);
  }
}

export async function deleteProjectAction(slug: string, projectId: string): Promise<ActionResult> {
  try {
    const context = await requireWorkspace(slug);
    assertPermission(context, PERMISSIONS.PROJECTS_DELETE);
    await deleteProject(context, projectId);
    redirect(`/w/${slug}/projects`);
  } catch (error) {
    return fail(error);
  }
}

export async function duplicateProjectAction(slug: string, projectId: string): Promise<ActionResult> {
  try {
    const context = await requireWorkspace(slug);
    assertPermission(context, PERMISSIONS.PROJECTS_CREATE);
    const copy = await duplicateProject(context, projectId);
    redirect(`/w/${slug}/projects/${copy.id}`);
  } catch (error) {
    return fail(error);
  }
}

export async function setProjectMembersAction(slug: string, projectId: string, formData: FormData): Promise<ActionResult> {
  try {
    const context = await requireWorkspace(slug);
    assertPermission(context, PERMISSIONS.PROJECTS_UPDATE);
    const userIds = formData.getAll("member").map(String);
    await setProjectMembers(context, projectId, userIds);
    revalidatePath(`/w/${slug}/projects/${projectId}/settings`);
    return { ok: true, message: "اعضای پروژه به‌روزرسانی شدند." };
  } catch (error) {
    return fail(error);
  }
}

const taskSchema = z.object({
  title: z.string().trim().min(2, { error: "عنوان کار کوتاه است." }).max(180),
  description: z.string().trim().max(5000).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
});

export async function createTaskAction(slug: string, projectId: string, formData: FormData): Promise<ActionResult> {
  try {
    const context = await requireWorkspace(slug);
    assertPermission(context, PERMISSIONS.TASKS_CREATE);
    const parsed = taskSchema.safeParse({
      title: formData.get("title"),
      description: String(formData.get("description") ?? ""),
      priority: String(formData.get("priority") ?? "MEDIUM"),
    });
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "اطلاعات کار معتبر نیست." };
    await createTask(context, {
      projectId,
      title: parsed.data.title,
      description: parsed.data.description,
      priority: parsed.data.priority,
      assigneeId: String(formData.get("assigneeId") ?? "") || null,
      dueDate: dateFromForm(formData.get("dueDate"), context.workspace.timezone),
      parentId: String(formData.get("parentId") ?? "") || null,
    });
    revalidatePath(`/w/${slug}/projects/${projectId}`);
    return { ok: true, message: "کار ایجاد شد." };
  } catch (error) {
    return fail(error);
  }
}

export async function updateTaskAction(slug: string, taskId: string, formData: FormData): Promise<ActionResult> {
  try {
    const context = await requireWorkspace(slug);
    assertPermission(context, PERMISSIONS.TASKS_UPDATE);
    const status = String(formData.get("status") ?? "");
    await updateTask(context, taskId, {
      title: formData.has("title") ? String(formData.get("title") ?? "") : undefined,
      description: formData.has("description") ? String(formData.get("description") ?? "") : undefined,
      status: TASK_STATUSES.includes(status as (typeof TASK_STATUSES)[number]) ? (status as (typeof TASK_STATUSES)[number]) : undefined,
      priority: formData.has("priority") ? (String(formData.get("priority")) as "LOW" | "MEDIUM" | "HIGH" | "URGENT") : undefined,
      assigneeId: formData.has("assigneeId") ? String(formData.get("assigneeId") ?? "") || null : undefined,
      dueDate: formData.has("dueDate") ? dateFromForm(formData.get("dueDate"), context.workspace.timezone) : undefined,
      estimatedMinutes: formData.has("estimatedMinutes") ? Number(formData.get("estimatedMinutes") || 0) || null : undefined,
    });
    revalidatePath(`/w/${slug}/tasks/${taskId}`);
    return { ok: true, message: "کار ذخیره شد." };
  } catch (error) {
    return fail(error);
  }
}

export async function moveTaskAction(slug: string, projectId: string, status: string, orderedIds: string[]): Promise<ActionResult> {
  try {
    const context = await requireWorkspace(slug);
    assertPermission(context, PERMISSIONS.TASKS_UPDATE);
    if (!TASK_STATUSES.includes(status as (typeof TASK_STATUSES)[number])) return { ok: false, message: "وضعیت معتبر نیست." };
    await moveTasks(context, { projectId, status: status as (typeof TASK_STATUSES)[number], orderedIds });
    revalidatePath(`/w/${slug}/projects/${projectId}/board`);
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function deleteTaskAction(slug: string, taskId: string): Promise<ActionResult> {
  try {
    const context = await requireWorkspace(slug);
    assertPermission(context, PERMISSIONS.TASKS_DELETE);
    await deleteTask(context, taskId);
    revalidatePath(`/w/${slug}`);
    return { ok: true, message: "کار حذف شد." };
  } catch (error) {
    return fail(error);
  }
}

export async function bulkTaskAction(slug: string, formData: FormData): Promise<ActionResult> {
  try {
    const context = await requireWorkspace(slug);
    const ids = formData.getAll("task").map(String);
    const operation = String(formData.get("operation") ?? "");
    if (operation === "delete") assertPermission(context, PERMISSIONS.TASKS_DELETE);
    else assertPermission(context, PERMISSIONS.TASKS_UPDATE);
    await bulkUpdateTasks(context, {
      ids,
      status: operation.startsWith("status:") ? (operation.slice(7) as (typeof TASK_STATUSES)[number]) : undefined,
      delete: operation === "delete",
    });
    return { ok: true, message: "عملیات گروهی انجام شد." };
  } catch (error) {
    return fail(error);
  }
}

export async function commentAction(slug: string, taskId: string, formData: FormData): Promise<ActionResult> {
  try {
    const context = await requireWorkspace(slug);
    assertPermission(context, PERMISSIONS.TASKS_UPDATE);
    await addComment(context, {
      taskId,
      body: String(formData.get("body") ?? ""),
      parentId: String(formData.get("parentId") ?? "") || null,
      mentionIds: formData.getAll("mention").map(String),
    });
    revalidatePath(`/w/${slug}/tasks/${taskId}`);
    return { ok: true, message: "دیدگاه ثبت شد." };
  } catch (error) {
    return fail(error);
  }
}

export async function editCommentAction(slug: string, taskId: string, commentId: string, formData: FormData): Promise<ActionResult> {
  try {
    const context = await requireWorkspace(slug);
    await updateComment(context, commentId, String(formData.get("body") ?? ""));
    revalidatePath(`/w/${slug}/tasks/${taskId}`);
    return { ok: true, message: "دیدگاه ویرایش شد." };
  } catch (error) {
    return fail(error);
  }
}

export async function deleteCommentAction(slug: string, taskId: string, commentId: string): Promise<ActionResult> {
  try {
    const context = await requireWorkspace(slug);
    await deleteComment(context, commentId);
    revalidatePath(`/w/${slug}/tasks/${taskId}`);
    return { ok: true, message: "دیدگاه حذف شد." };
  } catch (error) {
    return fail(error);
  }
}

export async function checklistAction(slug: string, taskId: string, formData: FormData): Promise<ActionResult> {
  try {
    const context = await requireWorkspace(slug);
    assertPermission(context, PERMISSIONS.TASKS_UPDATE);
    const kind = String(formData.get("kind") ?? "list");
    if (kind === "list") await addChecklist(context, taskId, String(formData.get("title") ?? ""));
    if (kind === "item") await addChecklistItem(context, String(formData.get("checklistId") ?? ""), String(formData.get("title") ?? ""));
    if (kind === "toggle") await toggleChecklistItem(context, String(formData.get("itemId") ?? ""), formData.get("done") === "true");
    revalidatePath(`/w/${slug}/tasks/${taskId}`);
    return { ok: true, message: "چک‌لیست به‌روزرسانی شد." };
  } catch (error) {
    return fail(error);
  }
}

export async function dependencyAction(slug: string, taskId: string, formData: FormData): Promise<ActionResult> {
  try {
    const context = await requireWorkspace(slug);
    assertPermission(context, PERMISSIONS.TASKS_UPDATE);
    const dependsOnId = String(formData.get("dependsOnId") ?? "");
    if (formData.get("remove") === "true") await removeDependency(context, taskId, dependsOnId);
    else await addDependency(context, taskId, dependsOnId);
    revalidatePath(`/w/${slug}/tasks/${taskId}`);
    return { ok: true, message: "وابستگی ذخیره شد." };
  } catch (error) {
    return fail(error);
  }
}

export async function logTimeAction(slug: string, taskId: string, formData: FormData): Promise<ActionResult> {
  try {
    const context = await requireWorkspace(slug);
    assertPermission(context, PERMISSIONS.TASKS_UPDATE);
    await logTime(context, taskId, Number(formData.get("minutes")), String(formData.get("note") ?? ""));
    revalidatePath(`/w/${slug}/tasks/${taskId}`);
    return { ok: true, message: "زمان ثبت شد." };
  } catch (error) {
    return fail(error);
  }
}

export async function createLabelAction(slug: string, formData: FormData): Promise<ActionResult> {
  try {
    const context = await requireWorkspace(slug);
    assertPermission(context, PERMISSIONS.TASKS_UPDATE);
    await ensureLabel(context.workspace.id, String(formData.get("name") ?? ""), String(formData.get("color") ?? "#0f766e"));
    return { ok: true, message: "برچسب ذخیره شد." };
  } catch (error) {
    return fail(error);
  }
}

export async function checkoutAction(slug: string, planKey: string): Promise<ActionResult<{ url?: string }>> {
  try {
    const context = await requireWorkspace(slug);
    assertPermission(context, PERMISSIONS.BILLING_MANAGE);
    const result = await createCheckout({
      workspaceId: context.workspace.id,
      planKey,
      actorId: context.user.id,
      slug,
    });
    if (result && "url" in result && result.url) redirect(result.url);
    revalidatePath(`/w/${slug}/settings/billing`);
    return { ok: true, message: "طرح رایگان فعال شد." };
  } catch (error) {
    return fail(error);
  }
}

export async function confirmDemoAction(slug: string, planKey: string): Promise<ActionResult> {
  try {
    const context = await requireWorkspace(slug);
    assertPermission(context, PERMISSIONS.BILLING_MANAGE);
    const meta = await requestMeta();
    await confirmDemoPlan({ workspaceId: context.workspace.id, planKey, actorId: context.user.id, ipAddress: meta.ipAddress });
    revalidatePath(`/w/${slug}/settings/billing`);
    return { ok: true, message: "پرداخت آزمایشی ثبت شد. این تراکنش واقعی نیست." };
  } catch (error) {
    return fail(error);
  }
}

export async function cancelPlanAction(slug: string): Promise<ActionResult> {
  try {
    const context = await requireWorkspace(slug);
    assertPermission(context, PERMISSIONS.BILLING_MANAGE);
    const meta = await requestMeta();
    await scheduleCancellation(context.workspace.id, context.user.id, meta.ipAddress);
    revalidatePath(`/w/${slug}/settings/billing`);
    return { ok: true, message: "لغو اشتراک برای پایان دوره فعلی ثبت شد." };
  } catch (error) {
    return fail(error);
  }
}
