"use client";

import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { addJalaliMonths, formatJalaliMonth, gregorianToJalali, jalaliWeekdayIndex, monthLength, weekdayLabels } from "@/lib/jalali";
import { faNumber } from "@/lib/utils";

export function JalaliDatePicker({ name, defaultValue }: { name: string; defaultValue?: string }) {
  const today = gregorianToJalali(new Date());
  const initial = parseValue(defaultValue) ?? today;
  const [cursor, setCursor] = useState({ year: initial.year, month: initial.month });
  const [value, setValue] = useState(defaultValue ?? "");
  const [open, setOpen] = useState(false);
  const days = useMemo(() => buildDays(cursor.year, cursor.month), [cursor]);

  return (
    <div className="relative">
      <input type="hidden" name={name} value={value} />
      <Button type="button" variant="outline" className="w-full justify-between" onClick={() => setOpen((current) => !current)}>
        <span>{value ? display(value) : "انتخاب تاریخ شمسی"}</span>
      </Button>
      {open ? (
        <div className="absolute z-20 mt-2 w-72 rounded-xl border border-border bg-card p-3 shadow-lg">
          <div className="mb-3 flex items-center justify-between">
            <Button type="button" size="sm" variant="ghost" onClick={() => setCursor((current) => addJalaliMonths(current.year, current.month, 1))}>
              ‹
            </Button>
            <strong className="text-sm">{formatJalaliMonth(cursor.year, cursor.month)}</strong>
            <Button type="button" size="sm" variant="ghost" onClick={() => setCursor((current) => addJalaliMonths(current.year, current.month, -1))}>
              ›
            </Button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground">
            {weekdayLabels().map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {days.map((day, index) =>
              day ? (
                <button
                  key={day}
                  type="button"
                  className="h-8 rounded-md text-sm hover:bg-accent"
                  onClick={() => {
                    setValue(`${cursor.year}-${String(cursor.month).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
                    setOpen(false);
                  }}
                >
                  {faNumber(day)}
                </button>
              ) : (
                <span key={`empty-${index}`} />
              ),
            )}
          </div>
          {value ? (
            <button type="button" className="mt-2 text-xs text-muted-foreground" onClick={() => setValue("")}>
              پاک کردن تاریخ
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function parseValue(value?: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? "");
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

function display(value: string) {
  const parsed = parseValue(value);
  if (!parsed) return value;
  return `${faNumber(parsed.day)} / ${faNumber(parsed.month)} / ${faNumber(parsed.year)}`;
}

function buildDays(year: number, month: number) {
  const offset = jalaliWeekdayIndex(year, month, 1);
  const length = monthLength(year, month);
  return [...Array(offset).fill(null), ...Array.from({ length }, (_, index) => index + 1)];
}
