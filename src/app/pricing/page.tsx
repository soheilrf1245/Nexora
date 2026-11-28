import Link from "next/link";

import { ThemeToggle } from "@/components/theme-toggle";
import { PLAN_DEFINITIONS, formatMoney, formatStorage } from "@/config/plans";
import { Button } from "@/components/ui/button";

export const metadata = { title: "قیمت‌ها" };

export default function PricingPage() {
  return (
    <main className="mx-auto max-w-6xl px-5 py-16">
      <div className="mb-8 flex justify-end">
        <ThemeToggle />
      </div>
      <h1 className="text-3xl font-semibold">طرح‌هایی که با اندازه تیم رشد می‌کنند</h1>
      <p className="mt-3 max-w-2xl leading-8 text-muted-foreground">قیمت‌ها به دلار است. پرداخت واقعی فقط وقتی Stripe تنظیم شده باشد انجام می‌شود.</p>
      <div className="mt-10 grid gap-4 md:grid-cols-4">
        {PLAN_DEFINITIONS.map((plan) => (
          <article key={plan.key} className="flex flex-col rounded-2xl border border-border bg-card p-5">
            <h2 className="text-xl font-semibold">{plan.name}</h2>
            <p className="mt-2 text-sm leading-7 text-muted-foreground">{plan.description}</p>
            <p className="my-4 text-lg">{formatMoney(plan.priceMonthly)}</p>
            <ul className="space-y-2 text-sm">
              {plan.features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
              <li>فضا: {plan.storageBytes === null ? "نامحدود" : formatStorage(plan.storageBytes)}</li>
            </ul>
            <Button asChild className="mt-6">
              <Link href="/register">انتخاب این طرح</Link>
            </Button>
          </article>
        ))}
      </div>
    </main>
  );
}
