export type PlanKey = "FREE" | "PRO" | "BUSINESS" | "ENTERPRISE";

export type PlanDefinition = {
  key: PlanKey;
  name: string;
  description: string;
  priceMonthly: number;
  memberLimit: number | null;
  projectLimit: number | null;
  storageBytes: bigint | null;
  sortOrder: number;
  features: string[];
};

const MB = BigInt(1024) * BigInt(1024);
const GB = MB * BigInt(1024);

export const PLAN_DEFINITIONS: PlanDefinition[] = [
  {
    key: "FREE",
    name: "رایگان",
    description: "برای شروع یک تیم کوچک و آزمایش جریان کار.",
    priceMonthly: 0,
    memberLimit: 5,
    projectLimit: 3,
    storageBytes: BigInt(100) * MB,
    sortOrder: 0,
    features: ["تا ۵ عضو", "۳ پروژه", "۱۰۰ مگابایت فضا", "تابلو، فهرست و تقویم"],
  },
  {
    key: "PRO",
    name: "حرفه‌ای",
    description: "برای تیم‌هایی که چند پروژه فعال را همزمان پیش می‌برند.",
    priceMonthly: 1900,
    memberLimit: 25,
    projectLimit: 30,
    storageBytes: BigInt(10) * GB,
    sortOrder: 1,
    features: ["تا ۲۵ عضو", "۳۰ پروژه", "۱۰ گیگابایت فضا", "۱۴ روز دوره آزمایشی"],
  },
  {
    key: "BUSINESS",
    name: "کسب‌وکار",
    description: "برای شرکت‌هایی که به نقش‌ها، گزارش و ظرفیت بیشتر نیاز دارند.",
    priceMonthly: 4900,
    memberLimit: 100,
    projectLimit: null,
    storageBytes: BigInt(100) * GB,
    sortOrder: 2,
    features: ["تا ۱۰۰ عضو", "پروژه نامحدود", "۱۰۰ گیگابایت فضا", "گزارش امنیتی"],
  },
  {
    key: "ENTERPRISE",
    name: "سازمانی",
    description: "برای سازمان‌هایی که محدودیت استاندارد برایشان کافی نیست.",
    priceMonthly: 0,
    memberLimit: null,
    projectLimit: null,
    storageBytes: null,
    sortOrder: 3,
    features: ["اعضای نامحدود", "پروژه نامحدود", "فضای نامحدود", "هماهنگی اختصاصی"],
  },
];

export function getPlanDefinition(key: string) {
  return PLAN_DEFINITIONS.find((plan) => plan.key === key) ?? null;
}

export function isWithinLimit(limit: number | bigint | null, current: number | bigint) {
  if (limit === null) return true;
  return current < limit;
}

export function formatStorage(bytes: number | bigint) {
  const value = typeof bytes === "bigint" ? Number(bytes) : bytes;
  const units = ["بایت", "کیلوبایت", "مگابایت", "گیگابایت", "ترابایت"];
  let size = value;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  const formatted = new Intl.NumberFormat("fa-IR", {
    maximumFractionDigits: size >= 10 || unit === 0 ? 0 : 1,
  }).format(size);
  return `${formatted} ${units[unit]}`;
}

export function formatMoney(cents: number) {
  if (cents === 0) return "رایگان";
  const amount = new Intl.NumberFormat("fa-IR").format(cents / 100);
  return `${amount} دلار در ماه`;
}
