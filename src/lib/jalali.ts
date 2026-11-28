import { jalaaliMonthLength, toGregorian, toJalaali } from "jalaali-js";

const MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];

const WEEKDAYS = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

export type JalaliDate = { year: number; month: number; day: number };

export function gregorianToJalali(date: Date, timeZone = "Asia/Tehran"): JalaliDate {
  const parts = zonedParts(date, timeZone);
  const jalali = toJalaali(parts.year, parts.month, parts.day);
  return { year: jalali.jy, month: jalali.jm, day: jalali.jd };
}

export function formatJalaliInput(date: Date | null | undefined, timeZone = "Asia/Tehran") {
  if (!date) return "";
  const jalali = gregorianToJalali(date, timeZone);
  return `${jalali.year}-${String(jalali.month).padStart(2, "0")}-${String(jalali.day).padStart(2, "0")}`;
}

export function formatJalali(date: Date | null | undefined, timeZone = "Asia/Tehran", withTime = false) {
  if (!date) return "—";
  const jalali = gregorianToJalali(date, timeZone);
  const day = new Intl.NumberFormat("fa-IR").format(jalali.day);
  const year = new Intl.NumberFormat("fa-IR").format(jalali.year);
  const label = `${day} ${MONTHS[jalali.month - 1]} ${year}`;
  if (!withTime) return label;
  const parts = zonedParts(date, timeZone);
  const hour = new Intl.NumberFormat("fa-IR", { minimumIntegerDigits: 2 }).format(parts.hour);
  const minute = new Intl.NumberFormat("fa-IR", { minimumIntegerDigits: 2 }).format(parts.minute);
  return `${label}، ${hour}:${minute}`;
}

export function formatJalaliMonth(year: number, month: number) {
  return `${MONTHS[month - 1]} ${new Intl.NumberFormat("fa-IR").format(year)}`;
}

export function monthLength(year: number, month: number) {
  return jalaaliMonthLength(year, month);
}

export function jalaliWeekdayIndex(year: number, month: number, day: number) {
  const gregorian = toGregorian(year, month, day);
  const date = new Date(Date.UTC(gregorian.gy, gregorian.gm - 1, gregorian.gd));
  const sundayBased = date.getUTCDay();
  return (sundayBased + 1) % 7;
}

export function weekdayLabels() {
  return WEEKDAYS;
}

export function monthNames() {
  return MONTHS;
}

export function jalaliToUtcEndOfDay(year: number, month: number, day: number, timeZone = "Asia/Tehran") {
  const gregorian = toGregorian(year, month, day);
  return zonedTimeToUtc(gregorian.gy, gregorian.gm, gregorian.gd, 23, 59, timeZone);
}

export function addJalaliMonths(year: number, month: number, amount: number) {
  const index = year * 12 + (month - 1) + amount;
  const nextYear = Math.floor(index / 12);
  const nextMonth = (index % 12) + 1;
  return { year: nextYear, month: nextMonth };
}

function zonedParts(date: Date, timeZone: string) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(formatter.formatToParts(date).map((part) => [part.type, part.value]));
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  };
}

function zonedTimeToUtc(year: number, month: number, day: number, hour: number, minute: number, timeZone: string) {
  const guess = new Date(Date.UTC(year, month - 1, day, hour, minute));
  const parts = zonedParts(guess, timeZone);
  const actual = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
  const desired = Date.UTC(year, month - 1, day, hour, minute);
  return new Date(guess.getTime() + (desired - actual));
}
