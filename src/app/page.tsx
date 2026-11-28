import Link from "next/link";
import { Suspense } from "react";

import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { getCurrentSession } from "@/lib/auth/session";
import { PLAN_DEFINITIONS, formatMoney } from "@/config/plans";

const features = [
  ["فضای کاری جدا", "هر شرکت داده‌های خودش را دارد و دسترسی در سرور بررسی می‌شود."],
  ["نقش و دعوت", "مالک، مدیر، سرپرست، عضو و بیننده با دعوت ایمیلی و انقضای مشخص."],
  ["پروژه و کار", "تابلو، فهرست، تقویم شمسی، وابستگی، چک‌لیست و دیدگاه."],
  ["اشتراک و سقف", "طرح‌ها، محدودیت عضو و پروژه، و اتصال قابل جایگزینی به Stripe."],
];

export default function HomePage() {
  return (
    <div>
      <Suspense fallback={<div className="h-16 border-b border-border" />}>
        <PublicBar />
      </Suspense>
      <main>
        <section className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-[1.2fr_0.8fr] md:py-24">
          <div>
            <p className="text-sm text-primary">پلتفرم مدیریت کار برای تیم‌ها</p>
            <h1 className="mt-3 text-4xl font-semibold leading-relaxed md:text-5xl">کار تیم را در یک فضای کاری آرام و دقیق جلو ببرید.</h1>
            <p className="mt-5 max-w-xl text-lg leading-9 text-muted-foreground">
              Nexora برای شرکت‌هایی ساخته شده که به پروژه، نقش، دعوت اعضا، فعالیت و اشتراک واقعی نیاز دارند؛ نه یک صفحه نمایشی.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild>
                <Link href="/register">ساخت فضای کاری</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/pricing">مشاهده طرح‌ها</Link>
              </Button>
            </div>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="mb-4 flex items-center justify-between text-sm">
              <span>تیم محصول</span>
              <span className="text-muted-foreground">امروز</span>
            </div>
            {["تعریف محدوده انتشار", "بازبینی جریان دعوت", "آماده‌سازی داشبورد"].map((item, index) => (
              <div key={item} className="mb-3 rounded-xl bg-muted px-4 py-3">
                <div className="text-sm font-medium">{item}</div>
                <div className="mt-1 text-xs text-muted-foreground">{["فوری", "در حال انجام", "برنامه‌ریزی"][index]}</div>
              </div>
            ))}
          </div>
        </section>
        <section className="mx-auto grid max-w-6xl gap-4 px-5 pb-16 md:grid-cols-4">
          {features.map(([title, body]) => (
            <article key={title} className="rounded-xl border border-border bg-card p-5">
              <h2 className="font-semibold">{title}</h2>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">{body}</p>
            </article>
          ))}
        </section>
        <section className="border-t border-border">
          <div className="mx-auto grid max-w-6xl gap-4 px-5 py-16 md:grid-cols-4">
            {PLAN_DEFINITIONS.map((plan) => (
              <article key={plan.key} className="rounded-xl border border-border p-5">
                <h3 className="text-lg font-semibold">{plan.name}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{formatMoney(plan.priceMonthly)}</p>
              </article>
            ))}
          </div>
        </section>
        <section className="mx-auto max-w-3xl px-5 pb-16">
          <h2 className="text-2xl font-semibold">پرسش‌های رایج</h2>
          <dl className="mt-6 space-y-5">
            {[
              ["داده‌های هر فضا جدا است؟", "بله. هر درخواست در سرور عضویت و سطح دسترسی همان فضای کاری را بررسی می‌کند."],
              ["تاریخ‌ها چطور ذخیره می‌شوند؟", "پایگاه داده زمان استاندارد را نگه می‌دارد و رابط کاربری تاریخ شمسی نشان می‌دهد."],
              ["پرداخت آزمایشی چیست؟", "اگر Stripe تنظیم نشده باشد، فقط در محیط توسعه می‌توان طرح را به‌صورت مشخص‌شده آزمایشی تغییر داد."],
              ["دعوت عضو چطور کار می‌کند؟", "پیوند دعوت زمان‌دار است، فقط هش آن ذخیره می‌شود و هر پیوند یک‌بار مصرف است."],
            ].map(([question, answer]) => (
              <div key={question}>
                <dt className="font-medium">{question}</dt>
                <dd className="mt-1 text-sm leading-7 text-muted-foreground">{answer}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
      <footer className="border-t border-border px-5 py-8 text-sm text-muted-foreground">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-3">
          <span>Nexora</span>
          <div className="flex gap-4">
            <Link href="/pricing">قیمت‌ها</Link>
            <Link href="/login">ورود</Link>
            <Link href="/register">ثبت‌نام</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

async function PublicBar() {
  const session = await getCurrentSession();
  return (
    <header className="border-b border-border">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link href="/" className="font-semibold">
          Nexora
        </Link>
        <nav className="flex items-center gap-4 text-sm">
          <ThemeToggle />
          <Link href="/pricing">قیمت‌ها</Link>
          {session?.user ? (
            <Link href="/workspaces">فضاهای کاری</Link>
          ) : (
            <>
              <Link href="/login">ورود</Link>
              <Button asChild size="sm">
                <Link href="/register">شروع</Link>
              </Button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
