import { Suspense } from "react";

import { KanbanBoard } from "@/components/kanban-board";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { JalaliDatePicker } from "@/components/jalali-date-picker";
import { PageSkeleton } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
import { requireWorkspace } from "@/lib/auth/session";
import { createTaskAction } from "@/modules/work/actions";
import { listBoard } from "@/services/tasks";
import { listMembers } from "@/services/members";

export default function BoardPage({ params }: { params: Promise<{ slug: string; projectId: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Board params={params} />
    </Suspense>
  );
}

async function Board({ params }: { params: Promise<{ slug: string; projectId: string }> }) {
  const { slug, projectId } = await params;
  const context = await requireWorkspace(slug);
  const [columns, members] = await Promise.all([listBoard(context.workspace.id, projectId), listMembers(context.workspace.id)]);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">تابلو</h1>
      <ActionForm action={createTaskAction.bind(null, slug, projectId)} className="grid gap-3 rounded-xl border border-border bg-card p-4 md:grid-cols-4">
        <Field label="عنوان">
          <Input name="title" required />
        </Field>
        <Field label="اولویت">
          <select name="priority" className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm">
            <option value="LOW">کم</option>
            <option value="MEDIUM">معمولی</option>
            <option value="HIGH">زیاد</option>
            <option value="URGENT">فوری</option>
          </select>
        </Field>
        <Field label="مسئول">
          <select name="assigneeId" className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm">
            <option value="">بدون مسئول</option>
            {members.map((member) => (
              <option key={member.userId} value={member.userId}>
                {member.user.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="مهلت">
          <JalaliDatePicker name="dueDate" />
        </Field>
        <SubmitButton>افزودن کار</SubmitButton>
      </ActionForm>
      <KanbanBoard
        slug={slug}
        projectId={projectId}
        columns={columns.map((column) => ({
          status: column.status,
          tasks: column.tasks.map((task) => ({ id: task.id, title: task.title, priority: task.priority })),
        }))}
      />
    </div>
  );
}
