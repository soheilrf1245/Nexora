import { PLAN_DEFINITIONS, formatStorage, isWithinLimit } from "@/config/plans";
import { LimitError, NotFoundError, ValidationError } from "@/lib/errors";
import { billingMode } from "@/config/env";
import { prisma } from "@/lib/db/prisma";
import { recordAudit } from "@/services/audit";

export async function ensurePlans() {
  for (const plan of PLAN_DEFINITIONS) {
    await prisma.plan.upsert({
      where: { key: plan.key },
      update: {
        name: plan.name,
        description: plan.description,
        priceMonthly: plan.priceMonthly,
        memberLimit: plan.memberLimit,
        projectLimit: plan.projectLimit,
        storageBytes: plan.storageBytes,
        sortOrder: plan.sortOrder,
      },
      create: {
        key: plan.key,
        name: plan.name,
        description: plan.description,
        priceMonthly: plan.priceMonthly,
        memberLimit: plan.memberLimit,
        projectLimit: plan.projectLimit,
        storageBytes: plan.storageBytes,
        sortOrder: plan.sortOrder,
      },
    });
  }
}

export async function startFreeSubscription(workspaceId: string) {
  await ensurePlans();
  const plan = await prisma.plan.findUniqueOrThrow({ where: { key: "FREE" } });
  const now = new Date();
  const end = new Date(now);
  end.setFullYear(end.getFullYear() + 1);
  return prisma.subscription.create({
    data: {
      workspaceId,
      planId: plan.id,
      status: "ACTIVE",
      provider: "none",
      currentPeriodStart: now,
      currentPeriodEnd: end,
    },
  });
}

export async function getBillingOverview(workspaceId: string) {
  await ensurePlans();
  const [subscription, plans, usage] = await Promise.all([
    prisma.subscription.findUnique({ where: { workspaceId }, include: { plan: true } }),
    prisma.plan.findMany({ where: { isPublic: true }, orderBy: { sortOrder: "asc" } }),
    measureUsage(workspaceId),
  ]);
  if (!subscription) throw new NotFoundError("اشتراکی برای این فضای کاری پیدا نشد.");
  return {
    mode: billingMode(),
    subscription,
    plans: plans.map(serializePlan),
    usage,
  };
}

export async function measureUsage(workspaceId: string) {
  const [members, projects, storage] = await Promise.all([
    prisma.workspaceMember.count({ where: { workspaceId } }),
    prisma.project.count({ where: { workspaceId, deletedAt: null, status: { not: "ARCHIVED" } } }),
    prisma.file.aggregate({
      where: { workspaceId, status: "READY" },
      _sum: { size: true },
    }),
  ]);
  return {
    members,
    projects,
    storageBytes: BigInt(storage._sum.size ?? 0),
  };
}

export async function snapshotUsage(workspaceId: string) {
  const usage = await measureUsage(workspaceId);
  const periodStart = new Date();
  periodStart.setDate(1);
  periodStart.setHours(0, 0, 0, 0);
  await prisma.usageRecord.createMany({
    data: [
      { workspaceId, metric: "members", value: BigInt(usage.members), periodStart },
      { workspaceId, metric: "projects", value: BigInt(usage.projects), periodStart },
      { workspaceId, metric: "storage", value: usage.storageBytes, periodStart },
    ],
  });
  return usage;
}

export async function assertCapacity(workspaceId: string, metric: "members" | "projects" | "storage", incoming = 1) {
  const subscription = await prisma.subscription.findUnique({
    where: { workspaceId },
    include: { plan: true },
  });
  if (!subscription) throw new NotFoundError("اشتراک فضای کاری پیدا نشد.");
  const usage = await measureUsage(workspaceId);
  if (metric === "members") {
    const pending = await prisma.workspaceInvitation.count({
      where: { workspaceId, status: "PENDING", expiresAt: { gt: new Date() } },
    });
    if (!isWithinLimit(subscription.plan.memberLimit, usage.members + pending + Math.max(incoming, 1) - 1)) {
      throw new LimitError("سقف اعضای این طرح پر شده است. برای دعوت بیشتر، طرح را ارتقا دهید.");
    }
  }
  if (metric === "projects" && !isWithinLimit(subscription.plan.projectLimit, usage.projects)) {
    throw new LimitError("سقف پروژه‌های این طرح پر شده است.");
  }
  if (metric === "storage") {
    const limit = subscription.plan.storageBytes;
    if (limit !== null && usage.storageBytes + BigInt(incoming) > limit) {
      throw new LimitError(`فضای ذخیره‌سازی این طرح تمام شده است. سقف فعلی ${formatStorage(limit)} است.`);
    }
  }
}

export function serializePlan(plan: {
  id: string;
  key: string;
  name: string;
  description: string;
  priceMonthly: number;
  memberLimit: number | null;
  projectLimit: number | null;
  storageBytes: bigint | null;
}) {
  return {
    ...plan,
    storageBytes: plan.storageBytes?.toString() ?? null,
  };
}

export async function applyPlanChange(input: {
  workspaceId: string;
  planKey: string;
  actorId: string;
  provider: string;
  providerCustomerId?: string | null;
  providerSubscriptionId?: string | null;
  status?: "TRIALING" | "ACTIVE" | "PAST_DUE" | "CANCELED";
  isDemo?: boolean;
  ipAddress?: string | null;
}) {
  const plan = await prisma.plan.findUnique({ where: { key: input.planKey } });
  if (!plan) throw new ValidationError("طرح انتخاب‌شده وجود ندارد.");
  const now = new Date();
  const end = new Date(now);
  end.setMonth(end.getMonth() + 1);
  const subscription = await prisma.$transaction(async (tx) => {
    const current = await tx.subscription.update({
      where: { workspaceId: input.workspaceId },
      data: {
        planId: plan.id,
        status: input.status ?? "ACTIVE",
        provider: input.provider,
        providerCustomerId: input.providerCustomerId,
        providerSubscriptionId: input.providerSubscriptionId,
        currentPeriodStart: now,
        currentPeriodEnd: end,
        cancelAtPeriodEnd: false,
        trialEndsAt: input.status === "TRIALING" ? end : null,
      },
    });
    const invoice = await tx.invoice.create({
      data: {
        workspaceId: input.workspaceId,
        subscriptionId: current.id,
        number: `NX-${Date.now()}`,
        amountCents: plan.priceMonthly,
        status: plan.priceMonthly === 0 ? "PAID" : "PAID",
        paidAt: now,
      },
    });
    if (plan.priceMonthly > 0) {
      await tx.payment.create({
        data: {
          invoiceId: invoice.id,
          workspaceId: input.workspaceId,
          amountCents: plan.priceMonthly,
          status: "SUCCEEDED",
          provider: input.provider,
          providerPaymentId: input.providerSubscriptionId,
          isDemo: input.isDemo ?? false,
        },
      });
    }
    return current;
  });
  await recordAudit({
    workspaceId: input.workspaceId,
    actorId: input.actorId,
    action: "billing.plan_changed",
    entityType: "subscription",
    entityId: subscription.id,
    metadata: { planKey: input.planKey, provider: input.provider, demo: input.isDemo ?? false },
    ipAddress: input.ipAddress,
  });
  return subscription;
}

export async function cancelSubscription(workspaceId: string, actorId: string, ipAddress?: string | null) {
  const subscription = await prisma.subscription.update({
    where: { workspaceId },
    data: { cancelAtPeriodEnd: true },
  });
  await recordAudit({
    workspaceId,
    actorId,
    action: "billing.cancellation_scheduled",
    entityType: "subscription",
    entityId: subscription.id,
    ipAddress,
  });
  return subscription;
}
