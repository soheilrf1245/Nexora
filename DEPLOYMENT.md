# استقرار

## توسعه

```powershell
docker compose up -d
npx prisma migrate deploy
npm run dev
npm run worker
```

`docker compose up -d` زیرساخت را بالا می‌آورد. سرویس‌های `app` و `worker` زیر profile به نام `app` هستند تا ساخت تصویر برنامه برای کار روزمره لازم نباشد:

```powershell
docker compose --profile app up -d --build
```

## تولید

1. راز تازه برای `BETTER_AUTH_SECRET` بسازید و `APP_URL` را روی دامنه واقعی بگذارید.
2. `NODE_ENV=production` باشد.
3. MySQL، Redis و ذخیره‌سازی S3 را با نشانی‌های داخلی پر کنید.
4. برای پرداخت، `BILLING_PROVIDER=stripe` و کلیدها و شناسه قیمت‌ها را تنظیم کنید. نقطه دریافت وب‌هوک `/api/webhooks/stripe` است.
5. `npx prisma migrate deploy` را قبل از بالا آمدن نسخه جدید اجرا کنید.
6. برنامه با خروجی `standalone` و کارگر با `npx tsx worker/index.ts` اجرا می‌شوند.

Dockerfile دو هدف دارد: مرحله نهایی `runner` برای برنامه و مرحله `worker` برای صف. سلامت سرویس از `GET /api/health` خوانده می‌شود.

seed را در تولید اجرا نکنید. اگر یک‌بار داده نمایشی لازم شد، فقط با `SEED_ALLOW=true` و آگاهی از اثر آن این کار را بکنید.

اگر دریافت تصویر از Docker Hub در شبکه شما بسته است، متغیرهای `MYSQL_IMAGE` و `REDIS_IMAGE` و `MINIO_IMAGE` و `MAILPIT_IMAGE` را به آینه در دسترس تغییر دهید.
