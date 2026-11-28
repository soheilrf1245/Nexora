import Link from "next/link";
import { Suspense } from "react";

import { TASK_STATUS_LABELS } from "@/config/labels";
import { StatusChart, TrendChart } from "@/components/dashboard-charts";
import { PageSkeleton } from "@/components/ui/card";
import { requireWorkspace } from "@/lib/auth/session";
import { formatJalali } from "@/lib/jalali";
import { faNumber } from "@/lib/utils";
import { describeActivity } from "@/config/labels";
import { getDashboard } from "@/services/dashboard";

export default function DashboardPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Dashboard params={params} />
    </Suspense>
  );
}

async function Dashboard({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const context = await requireWorkspace(slug);
  const data = await getDashboard(context.workspace.id, context.user.id);
  const stats = [
    ["پروژه‌ها", data.projectCount],
    ["پروژه‌های فعال", data.activeProjects],
    ["کارهای باز", data.openTasks],
    ["انجام‌شده", data.completedTasks],
    ["عقب‌افتاده", data.overdueTasks],
    ["کارهای من", data.myOpenTasks],
  ];
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{context.workspace.name}</h1>
          <p className="text-sm text-muted-foreground">{faNumber(data.members)} عضو</p>
        </div>
        <Link href={`/w/${slug}/projects/new`} className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground">
          پروژه جدید
        </Link>
      </div>
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {stats.map(([label, value]) => (
          <article key={label} className="rounded-xl border border-border bg-card p-4">
            <div className="text-sm text-muted-foreground">{label}</div>
            <div className="mt-2 text-2xl font-semibold">{faNumber(Number(value))}</div>
          </article>
        ))}
      </section>
      <section className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-xl border border-border bg-card p-4">
          <h2 className="font-semibold">روند تکمیل ۱۴ روز اخیر</h2>
          <TrendChart data={data.trend} />
        </article>
        <article className="rounded-xl border border-border bg-card p-4">
          <h2 className="font-semibold">وضعیت کارها</h2>
          <StatusChart
            data={data.statusGroups.map((group) => ({
              name: TASK_STATUS_LABELS[group.status],
              count: group.count,
            }))}
          />
        </article>
      </section>
      <section className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-xl border border-border bg-card p-4">
          <h2 className="font-semibold">موعدهای نزدیک</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {data.upcoming.length === 0 ? <li className="text-muted-foreground">موعد نزدیکی نیست.</li> : null}
            {data.upcoming.map((task) => (
              <li key={task.id} className="flex justify-between gap-3">
                <Link href={`/w/${slug}/tasks/${task.id}`}>{task.title}</Link>
                <span className="text-muted-foreground">{formatJalali(task.dueDate, context.workspace.timezone)}</span>
              </li>
            ))}
          </ul>
        </article>
        <article className="rounded-xl border border-border bg-card p-4">
          <h2 className="font-semibold">فعالیت اخیر</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {data.recentActivity.map((item) => (
              <li key={item.id}>
                {describeActivity(item.type, item.metadata as Record<string, unknown> | null)}
                <span className="mr-2 text-muted-foreground">{formatJalali(item.createdAt, context.workspace.timezone, true)}</span>
              </li>
            ))}
          </ul>
        </article>
      </section>
    </div>
  );
}
