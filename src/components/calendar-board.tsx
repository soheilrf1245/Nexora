"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { addJalaliMonths, formatJalaliMonth, jalaliWeekdayIndex, monthLength, weekdayLabels } from "@/lib/jalali";
import { updateTaskAction } from "@/modules/work/actions";
import { faNumber } from "@/lib/utils";

type CalendarTask = { id: string; title: string; year: number; month: number; day: number };

export function CalendarBoard({ slug, year, month, tasks }: { slug: string; year: number; month: number; tasks: CalendarTask[] }) {
  const [cursor, setCursor] = useState({ year, month });
  const [, startTransition] = useTransition();
  const cells = useMemo(() => buildCells(cursor.year, cursor.month), [cursor]);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <Button type="button" variant="outline" onClick={() => setCursor((current) => addJalaliMonths(current.year, current.month, -1))}>
          ماه قبل
        </Button>
        <h2 className="font-semibold">{formatJalaliMonth(cursor.year, cursor.month)}</h2>
        <Button type="button" variant="outline" onClick={() => setCursor((current) => addJalaliMonths(current.year, current.month, 1))}>
          ماه بعد
        </Button>
      </div>
      <div className="grid grid-cols-7 gap-2 text-center text-xs text-muted-foreground">
        {weekdayLabels().map((label) => (
          <div key={label}>{label}</div>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-7 gap-2">
        {cells.map((day, index) => {
          const dayTasks = day ? tasks.filter((task) => task.year === cursor.year && task.month === cursor.month && task.day === day) : [];
          return (
            <div
              key={day ?? `empty-${index}`}
              className="min-h-24 rounded-lg border border-border bg-card p-2 text-right"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                const taskId = event.dataTransfer.getData("text/plain");
                if (!day || !taskId) return;
                const formData = new FormData();
                formData.set("dueDate", `${cursor.year}-${String(cursor.month).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
                startTransition(() => {
                  void updateTaskAction(slug, taskId, formData);
                });
              }}
            >
              <div className="text-xs">{day ? faNumber(day) : ""}</div>
              {dayTasks.map((task) => (
                <Link
                  key={task.id}
                  href={`/w/${slug}/tasks/${task.id}`}
                  draggable
                  onDragStart={(event) => event.dataTransfer.setData("text/plain", task.id)}
                  className="mt-1 block truncate rounded bg-muted px-1 py-0.5 text-xs"
                >
                  {task.title}
                </Link>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function buildCells(year: number, month: number) {
  const offset = jalaliWeekdayIndex(year, month, 1);
  const length = monthLength(year, month);
  return [...Array(offset).fill(null), ...Array.from({ length }, (_, index) => index + 1)];
}
