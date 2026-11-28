export const PROJECT_STATUS_LABELS = {
  PLANNING: "برنامه‌ریزی",
  ACTIVE: "فعال",
  ON_HOLD: "متوقف",
  COMPLETED: "تمام‌شده",
  ARCHIVED: "بایگانی",
} as const;

export const TASK_STATUS_LABELS = {
  TODO: "انجام‌نشده",
  IN_PROGRESS: "در حال انجام",
  IN_REVIEW: "بازبینی",
  DONE: "انجام‌شده",
  CANCELLED: "لغوشده",
} as const;

export const TASK_PRIORITY_LABELS = {
  LOW: "کم",
  MEDIUM: "معمولی",
  HIGH: "زیاد",
  URGENT: "فوری",
} as const;

export const TASK_STATUSES = Object.keys(TASK_STATUS_LABELS) as Array<keyof typeof TASK_STATUS_LABELS>;

export const PROJECT_TEMPLATES = {
  blank: {
    label: "پروژه خالی",
    description: "فقط ساختار پروژه ساخته می‌شود.",
    tasks: [] as Array<{ title: string; status: keyof typeof TASK_STATUS_LABELS }>,
  },
  software: {
    label: "توسعه محصول",
    description: "کارهای شروع یک محصول نرم‌افزاری.",
    tasks: [
      { title: "تعریف مسئله و محدوده", status: "TODO" as const },
      { title: "طراحی جریان اصلی", status: "TODO" as const },
      { title: "پیاده‌سازی نسخه اول", status: "TODO" as const },
      { title: "بازبینی و انتشار", status: "TODO" as const },
    ],
  },
  marketing: {
    label: "کمپین",
    description: "کارهای آماده برای یک کمپین.",
    tasks: [
      { title: "تعیین مخاطب", status: "TODO" as const },
      { title: "تولید محتوا", status: "TODO" as const },
      { title: "زمان‌بندی انتشار", status: "TODO" as const },
      { title: "بررسی نتیجه", status: "TODO" as const },
    ],
  },
};

export function describeActivity(type: string, metadata: Record<string, unknown> | null | undefined) {
  const title = stringValue(metadata?.title);
  switch (type) {
    case "task.created":
      return `کار «${title}» ایجاد شد`;
    case "task.updated":
      return `کار «${title}» به‌روزرسانی شد`;
    case "task.status_changed":
      return `وضعیت «${title}» تغییر کرد`;
    case "task.assignee_changed":
      return `مسئول کار «${title}» تغییر کرد`;
    case "comment.added":
      return `دیدگاهی برای «${title}» ثبت شد`;
    case "project.created":
      return `پروژه «${title}» ایجاد شد`;
    case "project.updated":
      return `پروژه «${title}» به‌روزرسانی شد`;
    case "member.invited":
      return "عضو جدیدی دعوت شد";
    case "member.joined":
      return "عضو به فضای کاری پیوست";
    case "member.removed":
      return "یک عضو از فضای کاری حذف شد";
    case "role.changed":
      return "نقش یک عضو تغییر کرد";
    case "workspace.updated":
      return "اطلاعات فضای کاری به‌روزرسانی شد";
    case "workspace.ownership_transferred":
      return "مالکیت فضای کاری منتقل شد";
    default:
      return "فعالیت جدید ثبت شد";
  }
}

function stringValue(value: unknown) {
  return typeof value === "string" && value.trim() ? value : "بدون عنوان";
}
