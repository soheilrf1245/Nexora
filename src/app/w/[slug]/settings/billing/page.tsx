import { Suspense } from "react";

import { formatMoney, formatStorage } from "@/config/plans";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { PageSkeleton } from "@/components/ui/card";
import { billingMode } from "@/config/env";
import { requireWorkspace } from "@/lib/auth/session";
import { faNumber } from "@/lib/utils";
import { cancelPlanAction, checkoutAction, confirmDemoAction } from "@/modules/work/actions";
import { getBillingOverview } from "@/services/billing";

export default function BillingPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ demoPlan?: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Billing params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Billing({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ demoPlan?: string }>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const context = await requireWorkspace(slug);
  const billing = await getBillingOverview(context.workspace.id);
  const mode = billingMode();
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">اشتراک</h1>
      {mode === "demo" ? (
        <p className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          حالت آزمایشی پرداخت فعال است. هیچ مبلغی دریافت نمی‌شود و این صفحه در تولید، بدون Stripe، پرداخت را تأیید نمی‌کند.
        </p>
      ) : null}
      {mode === "unconfigured" ? (
        <p className="rounded-xl border border-border px-4 py-3 text-sm">پرداخت در این محیط پیکربندی نشده است.</p>
      ) : null}
      <section className="rounded-xl border border-border p-4 text-sm">
        <div>طرح فعلی: {billing.subscription.plan.name}</div>
        <div>وضعیت: {billing.subscription.status}</div>
        <div>اعضا: {faNumber(billing.usage.members)}</div>
        <div>پروژه‌ها: {faNumber(billing.usage.projects)}</div>
        <div>فضا: {formatStorage(billing.usage.storageBytes)}</div>
      </section>
      <div className="grid gap-3 md:grid-cols-2">
        {billing.plans.map((plan) => (
          <article key={plan.id} className="rounded-xl border border-border p-4">
            <h2 className="font-semibold">{plan.name}</h2>
            <p className="mt-1 text-sm">{formatMoney(plan.priceMonthly)}</p>
            {query.demoPlan === plan.key && mode === "demo" ? (
              <ActionForm action={confirmDemoAction.bind(null, slug, plan.key)} className="mt-3">
                <SubmitButton>تأیید پرداخت آزمایشی</SubmitButton>
              </ActionForm>
            ) : (
              <ActionForm action={checkoutAction.bind(null, slug, plan.key)} className="mt-3">
                <SubmitButton>انتخاب</SubmitButton>
              </ActionForm>
            )}
          </article>
        ))}
      </div>
      <ActionForm action={cancelPlanAction.bind(null, slug)}>
        <SubmitButton variant="outline">لغو در پایان دوره</SubmitButton>
      </ActionForm>
    </div>
  );
}
