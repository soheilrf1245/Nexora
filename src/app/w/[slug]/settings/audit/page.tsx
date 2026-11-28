import { Suspense } from "react";

import { PageSkeleton } from "@/components/ui/card";
import { PERMISSIONS } from "@/config/permissions";
import { assertPermission, requireWorkspace } from "@/lib/auth/session";
import { formatJalali } from "@/lib/jalali";
import { prisma } from "@/lib/db/prisma";

export default function AuditPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Audit params={params} />
    </Suspense>
  );
}

async function Audit({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const context = await requireWorkspace(slug);
  assertPermission(context, PERMISSIONS.AUDIT_READ);
  const logs = await prisma.auditLog.findMany({
    where: { workspaceId: context.workspace.id },
    include: { actor: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return (
    <div>
      <h1 className="text-2xl font-semibold">گزارش امنیتی</h1>
      <p className="mt-2 text-sm text-muted-foreground">این گزارش قابل ویرایش یا حذف از داخل برنامه نیست.</p>
      <div className="mt-4 overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-muted">
            <tr>
              <th className="p-3 text-right">زمان</th>
              <th className="p-3 text-right">کنش</th>
              <th className="p-3 text-right">انجام‌دهنده</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.id} className="border-t border-border">
                <td className="p-3">{formatJalali(log.createdAt, context.workspace.timezone, true)}</td>
                <td className="p-3 ltr-isolate">{log.action}</td>
                <td className="p-3">{log.actor?.name ?? "سیستم"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
