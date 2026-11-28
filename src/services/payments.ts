import Stripe from "stripe";

import { billingMode, getEnv } from "@/config/env";
import { ValidationError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/db/prisma";
import { applyPlanChange, cancelSubscription } from "@/services/billing";

const PRICE_BY_PLAN = () => {
  const env = getEnv();
  return {
    PRO: env.STRIPE_PRICE_PRO,
    BUSINESS: env.STRIPE_PRICE_BUSINESS,
    ENTERPRISE: env.STRIPE_PRICE_ENTERPRISE,
  } as Record<string, string | undefined>;
};

function stripeClient() {
  const key = getEnv().STRIPE_SECRET_KEY;
  if (!key) throw new ValidationError("Stripe پیکربندی نشده است.");
  return new Stripe(key);
}

export async function createCheckout(input: { workspaceId: string; planKey: string; actorId: string; slug: string }) {
  const mode = billingMode();
  if (input.planKey === "FREE") {
    return applyPlanChange({
      workspaceId: input.workspaceId,
      planKey: "FREE",
      actorId: input.actorId,
      provider: "none",
      status: "ACTIVE",
    });
  }
  if (mode === "demo") {
    return {
      demo: true,
      url: `/w/${input.slug}/settings/billing?demoPlan=${input.planKey}`,
    };
  }
  if (mode !== "stripe") throw new ValidationError("پرداخت در این محیط پیکربندی نشده است.");
  const price = PRICE_BY_PLAN()[input.planKey];
  if (!price) throw new ValidationError("شناسه قیمت Stripe برای این طرح تنظیم نشده است.");
  const env = getEnv();
  const session = await stripeClient().checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price, quantity: 1 }],
    success_url: `${env.APP_URL}/w/${input.slug}/settings/billing?checkout=success`,
    cancel_url: `${env.APP_URL}/w/${input.slug}/settings/billing?checkout=cancel`,
    metadata: { workspaceId: input.workspaceId, planKey: input.planKey, actorId: input.actorId },
    subscription_data: { metadata: { workspaceId: input.workspaceId, planKey: input.planKey } },
  });
  return { demo: false, url: session.url };
}

export async function confirmDemoPlan(input: { workspaceId: string; planKey: string; actorId: string; ipAddress?: string | null }) {
  if (billingMode() !== "demo") throw new ValidationError("پرداخت آزمایشی فقط در محیط توسعه فعال است.");
  return applyPlanChange({
    ...input,
    provider: "demo",
    status: input.planKey === "PRO" ? "TRIALING" : "ACTIVE",
    isDemo: true,
  });
}

export async function scheduleCancellation(workspaceId: string, actorId: string, ipAddress?: string | null) {
  const mode = billingMode();
  const subscription = await prisma.subscription.findUnique({ where: { workspaceId } });
  if (mode === "stripe" && subscription?.providerSubscriptionId) {
    await stripeClient().subscriptions.update(subscription.providerSubscriptionId, { cancel_at_period_end: true });
  }
  return cancelSubscription(workspaceId, actorId, ipAddress);
}

export async function handleStripeWebhook(payload: string, signature: string | null) {
  const secret = getEnv().STRIPE_WEBHOOK_SECRET;
  if (!secret || !signature) throw new ValidationError("امضای وب‌هوک موجود نیست.");
  const event = stripeClient().webhooks.constructEvent(payload, signature, secret);
  try {
    await prisma.webhookEvent.create({
      data: {
        provider: "stripe",
        eventId: event.id,
        type: event.type,
        payload: event as unknown as object,
        status: "received",
      },
    });
  } catch (error) {
    if (isUniqueError(error)) return { duplicate: true };
    throw error;
  }
  try {
    await processStripeEvent(event);
    await prisma.webhookEvent.update({
      where: { provider_eventId: { provider: "stripe", eventId: event.id } },
      data: { status: "processed", processedAt: new Date() },
    });
  } catch (error) {
    logger.error({ err: error, eventId: event.id }, "stripe webhook failed");
    await prisma.webhookEvent.update({
      where: { provider_eventId: { provider: "stripe", eventId: event.id } },
      data: { status: "failed", error: error instanceof Error ? error.message : "failed" },
    });
    throw error;
  }
  return { duplicate: false };
}

async function processStripeEvent(event: Stripe.Event) {
  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    const workspaceId = session.metadata?.workspaceId;
    const planKey = session.metadata?.planKey;
    const actorId = session.metadata?.actorId;
    if (!workspaceId || !planKey || !actorId) return;
    await applyPlanChange({
      workspaceId,
      planKey,
      actorId,
      provider: "stripe",
      providerCustomerId: typeof session.customer === "string" ? session.customer : null,
      providerSubscriptionId: typeof session.subscription === "string" ? session.subscription : null,
      status: "ACTIVE",
    });
  }
  if (event.type === "customer.subscription.deleted") {
    const subscription = event.data.object;
    const workspaceId = subscription.metadata?.workspaceId;
    if (!workspaceId) return;
    await applyPlanChange({
      workspaceId,
      planKey: "FREE",
      actorId: workspaceId,
      provider: "stripe",
      providerSubscriptionId: subscription.id,
      status: "CANCELED",
    });
  }
}

function isUniqueError(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: string }).code === "P2002";
}
