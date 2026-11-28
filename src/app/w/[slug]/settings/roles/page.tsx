import { Suspense } from "react";

import { PERMISSION_LABELS } from "@/config/permissions";
import { PageSkeleton } from "@/components/ui/card";
import { requireWorkspace } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export default function RolesPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Roles params={params} />
    </Suspense>
  );
}

async function Roles({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const context = await requireWorkspace(slug);
  const roles = await prisma.role.findMany({
    where: { workspaceId: context.workspace.id },
    include: { permissions: true },
    orderBy: { key: "asc" },
  });
  return (
    <div>
      <h1 className="text-2xl font-semibold">نقش‌ها و دسترسی‌ها</h1>
      <p className="mt-2 text-sm leading-7 text-muted-foreground">
        نقش‌های سیستمی هنگام ساخت فضا ساخته می‌شوند. مدل داده برای نقش سفارشی در آینده آماده است.
      </p>
      <div className="mt-4 space-y-4">
        {roles.map((role) => (
          <article key={role.id} className="rounded-xl border border-border p-4">
            <h2 className="font-semibold">{role.name}</h2>
            <ul className="mt-2 flex flex-wrap gap-2 text-xs">
              {role.permissions.map((permission) => (
                <li key={permission.permissionKey} className="rounded-full bg-muted px-2 py-1">
                  {PERMISSION_LABELS[permission.permissionKey as keyof typeof PERMISSION_LABELS] ?? permission.permissionKey}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </div>
  );
}
