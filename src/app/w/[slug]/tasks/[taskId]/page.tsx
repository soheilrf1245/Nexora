import Link from "next/link";
import { Suspense } from "react";

import { TASK_PRIORITY_LABELS, TASK_STATUS_LABELS } from "@/config/labels";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { JalaliDatePicker } from "@/components/jalali-date-picker";
import { PageSkeleton } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/field";
import { requireWorkspace } from "@/lib/auth/session";
import { formatJalali, formatJalaliInput } from "@/lib/jalali";
import { faNumber } from "@/lib/utils";
import {
  checklistAction,
  commentAction,
  createTaskAction,
  deleteCommentAction,
  deleteTaskAction,
  dependencyAction,
  logTimeAction,
  updateTaskAction,
} from "@/modules/work/actions";
import { listMembers } from "@/services/members";
import { getTask, listTasks } from "@/services/tasks";

export default function TaskPage({ params }: { params: Promise<{ slug: string; taskId: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TaskDetail params={params} />
    </Suspense>
  );
}

async function TaskDetail({ params }: { params: Promise<{ slug: string; taskId: string }> }) {
  const { slug, taskId } = await params;
  const context = await requireWorkspace(slug);
  const [task, members, siblings] = await Promise.all([
    getTask(context.workspace.id, taskId),
    listMembers(context.workspace.id),
    listTasks(context.workspace.id, { projectId: undefined, pageSize: 50 }),
  ]);
  const projectTasks = siblings.items.filter((item) => item.projectId === task.projectId && item.id !== task.id);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-6">
        <div>
          <Link href={`/w/${slug}/projects/${task.projectId}/board`} className="text-sm text-muted-foreground">
            {task.project.name}
          </Link>
          <h1 className="mt-1 text-2xl font-semibold">{task.title}</h1>
        </div>
        <ActionForm action={updateTaskAction.bind(null, slug, task.id)}>
          <Field label="عنوان">
            <Input name="title" defaultValue={task.title} required />
          </Field>
          <Field label="توضیح">
            <Textarea name="description" defaultValue={task.description ?? ""} />
          </Field>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="وضعیت">
              <select name="status" defaultValue={task.status} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm">
                {Object.entries(TASK_STATUS_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </Field>
            <Field label="اولویت">
              <select name="priority" defaultValue={task.priority} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm">
                {Object.entries(TASK_PRIORITY_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </Field>
            <Field label="مسئول">
              <select name="assigneeId" defaultValue={task.assigneeId ?? ""} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm">
                <option value="">بدون مسئول</option>
                {members.map((member) => (
                  <option key={member.userId} value={member.userId}>{member.user.name}</option>
                ))}
              </select>
            </Field>
            <Field label="مهلت شمسی">
              <JalaliDatePicker name="dueDate" defaultValue={formatJalaliInput(task.dueDate, context.workspace.timezone)} />
            </Field>
            <Field label="برآورد دقیقه">
              <Input name="estimatedMinutes" type="number" min={0} defaultValue={task.estimatedMinutes ?? ""} />
            </Field>
          </div>
          <SubmitButton>ذخیره کار</SubmitButton>
        </ActionForm>

        <section>
          <h2 className="font-semibold">زیروظیفه‌ها</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {task.subtasks.map((subtask) => (
              <li key={subtask.id}>
                <Link href={`/w/${slug}/tasks/${subtask.id}`}>{subtask.title}</Link>
              </li>
            ))}
          </ul>
          <ActionForm action={createTaskAction.bind(null, slug, task.projectId)}>
            <input type="hidden" name="parentId" value={task.id} />
            <div className="mt-3 flex gap-2">
              <Input name="title" placeholder="زیروظیفه تازه" required />
              <SubmitButton>افزودن</SubmitButton>
            </div>
          </ActionForm>
        </section>

        <section>
          <h2 className="font-semibold">چک‌لیست</h2>
          {task.checklists.map((checklist) => (
            <div key={checklist.id} className="mt-3 rounded-xl border border-border p-3">
              <h3 className="text-sm font-medium">{checklist.title}</h3>
              {checklist.items.map((item) => (
                <ActionForm key={item.id} action={checklistAction.bind(null, slug, task.id)}>
                  <input type="hidden" name="kind" value="toggle" />
                  <input type="hidden" name="itemId" value={item.id} />
                  <input type="hidden" name="done" value={String(!item.isDone)} />
                  <button className="mt-2 block text-sm" type="submit">
                    {item.isDone ? "☑" : "☐"} {item.title}
                  </button>
                </ActionForm>
              ))}
              <ActionForm action={checklistAction.bind(null, slug, task.id)}>
                <input type="hidden" name="kind" value="item" />
                <input type="hidden" name="checklistId" value={checklist.id} />
                <div className="mt-2 flex gap-2">
                  <Input name="title" placeholder="مورد جدید" />
                  <SubmitButton>افزودن</SubmitButton>
                </div>
              </ActionForm>
            </div>
          ))}
          <ActionForm action={checklistAction.bind(null, slug, task.id)}>
            <input type="hidden" name="kind" value="list" />
            <div className="mt-3 flex gap-2">
              <Input name="title" placeholder="چک‌لیست تازه" />
              <SubmitButton>ساخت</SubmitButton>
            </div>
          </ActionForm>
        </section>

        <section>
          <h2 className="font-semibold">دیدگاه‌ها</h2>
          <ul className="mt-3 space-y-3">
            {task.comments.map((comment) => (
              <li key={comment.id} className="rounded-xl border border-border p-3">
                <div className="text-sm font-medium">{comment.author.name}</div>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-7">{comment.body}</p>
                <div className="mt-1 text-xs text-muted-foreground">{formatJalali(comment.createdAt, context.workspace.timezone, true)}</div>
                {comment.authorId === context.user.id ? (
                  <ActionForm action={deleteCommentAction.bind(null, slug, task.id, comment.id)}>
                    <button className="mt-2 text-xs text-destructive" type="submit">حذف</button>
                  </ActionForm>
                ) : null}
              </li>
            ))}
          </ul>
          <ActionForm action={commentAction.bind(null, slug, task.id)} className="mt-3">
            <Textarea name="body" placeholder="دیدگاه" required />
            <Field label="نام‌بردن">
              <select name="mention" className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm">
                <option value="">بدون نام</option>
                {members.map((member) => (
                  <option key={member.userId} value={member.userId}>{member.user.name}</option>
                ))}
              </select>
            </Field>
            <SubmitButton>ثبت دیدگاه</SubmitButton>
          </ActionForm>
        </section>
      </div>

      <aside className="space-y-4">
        <section className="rounded-xl border border-border p-4 text-sm">
          <div>زمان برآوردی: {task.estimatedMinutes ? `${faNumber(task.estimatedMinutes)} دقیقه` : "—"}</div>
          <div className="mt-1">زمان ثبت‌شده: {faNumber(task.loggedMinutes)} دقیقه</div>
          <ActionForm action={logTimeAction.bind(null, slug, task.id)} className="mt-3">
            <Input name="minutes" type="number" min={1} placeholder="دقیقه" required />
            <Input name="note" placeholder="یادداشت" />
            <SubmitButton>ثبت زمان</SubmitButton>
          </ActionForm>
        </section>
        <section className="rounded-xl border border-border p-4">
          <h2 className="text-sm font-semibold">وابستگی</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {task.dependencies.map((dependency) => (
              <li key={dependency.id}>{dependency.dependsOn.title}</li>
            ))}
          </ul>
          <ActionForm action={dependencyAction.bind(null, slug, task.id)} className="mt-3">
            <select name="dependsOnId" className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm">
              {projectTasks.map((item) => (
                <option key={item.id} value={item.id}>{item.title}</option>
              ))}
            </select>
            <SubmitButton>افزودن وابستگی</SubmitButton>
          </ActionForm>
        </section>
        <section className="rounded-xl border border-border p-4 text-sm">
          <h2 className="font-semibold">پیوست‌ها</h2>
          <ul className="mt-2 space-y-1">
            {task.attachments.map((attachment) => (
              <li key={attachment.id}>
                <a href={`/api/v1/files/${attachment.fileId}`}>{attachment.file.filename}</a>
              </li>
            ))}
          </ul>
          <form className="mt-3" action={`/api/v1/files?workspace=${slug}&taskId=${task.id}`} method="post" encType="multipart/form-data">
            <input name="file" type="file" required className="text-xs" />
            <button className="mt-2 rounded-lg bg-muted px-3 py-2 text-xs" type="submit">بارگذاری</button>
          </form>
        </section>
        <ActionForm action={deleteTaskAction.bind(null, slug, task.id)}>
          <SubmitButton variant="destructive">حذف کار</SubmitButton>
        </ActionForm>
      </aside>
    </div>
  );
}
