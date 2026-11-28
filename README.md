# Nexora

Nexora یک سکوی چندمستأجری برای مدیریت فضای کاری، اعضا، پروژه و کار است. داده‌ها در MySQL ذخیره می‌شوند، دسترسی در سرور بررسی می‌شود و رابط کاربری فارسی و راست‌به‌چپ است.

## امکانات

- ثبت‌نام، ورود، تأیید ایمیل، بازیابی رمز، نشست‌ها و حذف حساب
- فضای کاری، نقش‌های OWNER و ADMIN و MANAGER و MEMBER و VIEWER، و دعوت با توکن هش‌شده
- پروژه، کار، تابلو، فهرست، تقویم شمسی، دیدگاه، چک‌لیست، وابستگی و پیوست
- داشبورد با آمار واقعی، اعلان، فعالیت و گزارش امنیتی
- طرح اشتراک، محدودیت مصرف، Stripe در صورت تنظیم کلید، و پرداخت آزمایشی فقط خارج از تولید
- فایل روی ذخیره‌سازی سازگار با S3، و صف پس‌زمینه با Redis و BullMQ

## فناوری

Next.js، TypeScript، Tailwind CSS، Prisma، MySQL، Better Auth، Redis، BullMQ، Vitest و Playwright.

## پیش‌نیاز

- Node.js 22 یا جدیدتر
- Docker برای MySQL و Redis و Mailpit و MinIO

## راه‌اندازی

```powershell
copy .env.example .env
docker compose up -d
npm install
npx prisma migrate deploy
npm run db:seed
npm run dev
```

برنامه روی `http://localhost:3000` بالا می‌آید. ایمیل‌های توسعه در Mailpit روی `http://localhost:8025` دیده می‌شوند.

کارگر صف جدا اجرا می‌شود:

```powershell
npm run worker
```

## حساب نمونه

بعد از seed این حساب‌ها وجود دارند. رمز هر سه `Demo1234!` است.

| ایمیل | نقش در فضای `demo` |
| --- | --- |
| demo@nexora.local | مالک |
| member@nexora.local | عضو |
| viewer@nexora.local | بیننده |

نام فضای نمونه «تیم نمونه» و نشانی آن `demo` است. seed در `NODE_ENV=production` اجرا نمی‌شود مگر `SEED_ALLOW=true` باشد.

## متغیرهای محیطی

نمونه کامل در `.env.example` است.

- `BETTER_AUTH_SECRET` باید حداقل ۳۲ نویسه تصادفی باشد.
- `GOOGLE_CLIENT_ID` و `GOOGLE_CLIENT_SECRET` اختیاری‌اند. اگر هر دو پر شوند، دکمه ورود با Google نشان داده می‌شود.
- `STRIPE_SECRET_KEY` و `STRIPE_WEBHOOK_SECRET` و شناسه قیمت‌ها برای پرداخت واقعی لازم‌اند. بدون آن‌ها در تولید پرداخت جعلی نمایش داده نمی‌شود.
- `SENTRY_DSN` اختیاری است.

## دستورها

```powershell
npm run typecheck
npm run lint
npm test
npm run test:e2e
npm run build
```

آزمون انتهابه‌انتها به seed و پایگاه داده روشن نیاز دارد.

## مستندات

- [ARCHITECTURE.md](ARCHITECTURE.md)
- [DATABASE.md](DATABASE.md)
- [SECURITY.md](SECURITY.md)
- [API.md](API.md)
- [DEPLOYMENT.md](DEPLOYMENT.md)
- [CONTRIBUTING.md](CONTRIBUTING.md)
- [PROJECT_PROGRESS.md](PROJECT_PROGRESS.md)
