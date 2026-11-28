import { Suspense } from "react";

import { describeActivity } from "@/config/labels";
import { PageSkeleton } from "@/components/ui/card";
import { requireWorkspace } from "@/lib/auth/session";
import { formatJalali } from "@/lib/jalali";
import { prisma } from "@/lib/db/prisma";

export default function ActivityPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Activity params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Activity({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const context = await requireWorkspace(slug);
  const items = await prisma.activityLog.findMany({
    where: { workspaceId: context.workspace.id, ...(query.q ? { type: { contains: query.q } } : {}) },
    include: { actor: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return (
    <div>
      <h1 className="text-2xl font-semibold">فعالیت‌ها</h1>
      <form className="mt-4" action={`/w/${slug}/activity`}>
        <input name="q" defaultValue={query.q} placeholder="فیلتر نوع فعالیت" className="h-10 rounded-lg border border-border px-3 text-sm" />
      </form>
      <ul className="mt-4 space-y-2 text-sm">
        {items.map((item) => (
          <li key={item.id} className="rounded-lg border border-border px-3 py-2">
            <span>{item.actor?.name ?? "سیستم"}: </span>
            {describeActivity(item.type, item.metadata as Record<string, unknown> | null)}
            <span className="mr-2 text-muted-foreground">{formatJalali(item.createdAt, context.workspace.timezone, true)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
