import { NextResponse } from "next/server";

const spec = {
  openapi: "3.0.3",
  info: {
    title: "Nexora API",
    version: "0.1.0",
    description: "رابط‌های عمومی Nexora. منطق کسب‌وکار در لایه سرویس است و هر مسیر فضای کاری عضویت را در سرور بررسی می‌کند.",
  },
  paths: {
    "/api/health": { get: { summary: "سلامت پایگاه داده و Redis" } },
    "/api/auth/{path}": { get: { summary: "مسیرهای Better Auth" }, post: { summary: "مسیرهای Better Auth" } },
    "/api/v1/files": { post: { summary: "بارگذاری تصویر پروفایل، نشان فضا یا پیوست کار" } },
    "/api/v1/files/{id}": { get: { summary: "هدایت به نشانی امضاشده پس از بررسی دسترسی" } },
    "/api/v1/workspaces/{slug}/search": { get: { summary: "جستجوی پروژه‌ها، کارها و اعضا در فضای جاری" } },
    "/api/notifications/stream": { get: { summary: "جریان اعلان با SSE و Redis. بدون Redis فقط پیام آماده و ping می‌فرستد." } },
    "/api/webhooks/stripe": { post: { summary: "وب‌هوک Stripe با بررسی امضا و جلوگیری از پردازش تکراری" } },
  },
};

export function GET() {
  return NextResponse.json(spec);
}
