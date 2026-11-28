import { Suspense } from "react";

import { CalendarBoard } from "@/components/calendar-board";
import { PageSkeleton } from "@/components/ui/card";
import { requireWorkspace } from "@/lib/auth/session";
import { gregorianToJalali } from "@/lib/jalali";
import { listTasks } from "@/services/tasks";

export default function CalendarPage({ params }: { params: Promise<{ slug: string; projectId: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Calendar params={params} />
    </Suspense>
  );
}

async function Calendar({ params }: { params: Promise<{ slug: string; projectId: string }> }) {
  const { slug, projectId } = await params;
  const context = await requireWorkspace(slug);
  const result = await listTasks(context.workspace.id, { projectId, pageSize: 100 });
  const today = gregorianToJalali(new Date(), context.workspace.timezone);
  return (
    <div>
      <h1 className="mb-4 text-2xl font-semibold">تقویم شمسی</h1>
      <CalendarBoard
        slug={slug}
        year={today.year}
        month={today.month}
        tasks={result.items
          .filter((task) => task.dueDate)
          .map((task) => {
            const jalali = gregorianToJalali(task.dueDate!, context.workspace.timezone);
            return { id: task.id, title: task.title, year: jalali.year, month: jalali.month, day: jalali.day };
          })}
      />
    </div>
  );
}
