import Link from "next/link";
import { Suspense } from "react";

import { TASK_PRIORITY_LABELS, TASK_STATUS_LABELS } from "@/config/labels";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { EmptyState, PageSkeleton } from "@/components/ui/card";
import { requireWorkspace } from "@/lib/auth/session";
import { formatJalali } from "@/lib/jalali";
import { bulkTaskAction } from "@/modules/work/actions";
import { listTasks } from "@/services/tasks";

export default function ListPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; projectId: string }>;
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TaskList params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function TaskList({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; projectId: string }>;
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  const { slug, projectId } = await params;
  const query = await searchParams;
  const context = await requireWorkspace(slug);
  const page = Number(query.page ?? 1);
  const result = await listTasks(context.workspace.id, {
    projectId,
    q: query.q,
    status: query.status as never,
    page,
    sort: "updatedAt",
  });
  return (
    <div>
      <h1 className="text-2xl font-semibold">فهرست کارها</h1>
      <form className="mt-4 flex flex-wrap gap-2" action={`/w/${slug}/projects/${projectId}/list`}>
        <input name="q" defaultValue={query.q} placeholder="جستجو" className="h-10 rounded-lg border border-border px-3 text-sm" />
        <select name="status" defaultValue={query.status ?? ""} className="h-10 rounded-lg border border-border bg-card px-3 text-sm">
          <option value="">همه وضعیت‌ها</option>
          {Object.entries(TASK_STATUS_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <button className="rounded-lg bg-muted px-4 text-sm">اعمال</button>
      </form>
      {result.items.length === 0 ? (
        <div className="mt-6">
          <EmptyState title="کاری پیدا نشد" body="فیلتر را تغییر دهید یا کار تازه‌ای در تابلو بسازید." />
        </div>
      ) : (
        <ActionForm action={bulkTaskAction.bind(null, slug)} className="mt-4">
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  <th className="p-3" />
                  <th className="p-3 text-right">عنوان</th>
                  <th className="p-3 text-right">وضعیت</th>
                  <th className="p-3 text-right">اولویت</th>
                  <th className="p-3 text-right">مهلت</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((task) => (
                  <tr key={task.id} className="border-t border-border">
                    <td className="p-3">
                      <input type="checkbox" name="task" value={task.id} aria-label={`انتخاب ${task.title}`} />
                    </td>
                    <td className="p-3">
                      <Link href={`/w/${slug}/tasks/${task.id}`}>{task.title}</Link>
                    </td>
                    <td className="p-3">{TASK_STATUS_LABELS[task.status]}</td>
                    <td className="p-3">{TASK_PRIORITY_LABELS[task.priority]}</td>
                    <td className="p-3">{formatJalali(task.dueDate, context.workspace.timezone)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <select name="operation" className="h-10 rounded-lg border border-border bg-card px-3 text-sm">
              <option value="status:TODO">انتقال به انجام‌نشده</option>
              <option value="status:IN_PROGRESS">انتقال به در حال انجام</option>
              <option value="status:DONE">انتقال به انجام‌شده</option>
              <option value="delete">حذف</option>
            </select>
            <SubmitButton>اجرای گروهی</SubmitButton>
          </div>
        </ActionForm>
      )}
      <p className="mt-3 text-xs text-muted-foreground">
        صفحه {page} از {Math.max(1, Math.ceil(result.total / result.pageSize))}
      </p>
    </div>
  );
}
