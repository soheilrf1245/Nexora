import Link from "next/link";
import { Suspense } from "react";

import { PageSkeleton } from "@/components/ui/card";
import { requireWorkspace } from "@/lib/auth/session";
import { formatJalali } from "@/lib/jalali";
import { myTasks } from "@/services/tasks";

export default function MyTasksPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MyTasks params={params} />
    </Suspense>
  );
}

async function MyTasks({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const context = await requireWorkspace(slug);
  const groups = await myTasks(context.user.id, context.workspace.id);
  const sections = [
    ["عقب‌افتاده", groups.overdue],
    ["پیش رو", groups.due],
    ["انجام‌شده", groups.completed],
  ] as const;
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">کارهای من</h1>
      {sections.map(([title, tasks]) => (
        <section key={title}>
          <h2 className="font-semibold">{title}</h2>
          {tasks.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">موردی نیست.</p> : null}
          <ul className="mt-2 space-y-2">
            {tasks.map((task) => (
              <li key={task.id} className="rounded-lg border border-border px-3 py-2 text-sm">
                <Link href={`/w/${slug}/tasks/${task.id}`}>{task.title}</Link>
                <span className="mr-2 text-muted-foreground">{formatJalali(task.dueDate, context.workspace.timezone)}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
