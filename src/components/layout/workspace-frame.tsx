import Link from "next/link";
import { Suspense } from "react";

import { ThemeToggle } from "@/components/theme-toggle";
import { logoutAction } from "@/modules/auth/actions";
import { hasPermission, type Permission } from "@/config/permissions";
import { PageSkeleton } from "@/components/ui/card";
import { requireWorkspace } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export function WorkspaceFrame({
  params,
  children,
}: {
  params: Promise<{ slug: string }>;
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="p-6"><PageSkeleton /></div>}>
      <Frame params={params}>{children}</Frame>
    </Suspense>
  );
}

async function Frame({ params, children }: { params: Promise<{ slug: string }>; children: React.ReactNode }) {
  const { slug } = await params;
  const context = await requireWorkspace(slug);
  const unread = await prisma.notification.count({ where: { userId: context.user.id, readAt: null } });
  const items = navItems(slug).filter((item) => !item.permission || hasPermission(context.permissions, item.permission));

  return (
    <div className="min-h-screen md:grid md:grid-cols-[240px_1fr]">
      <aside className="border-b border-border bg-card md:border-b-0 md:border-l">
        <div className="flex items-center justify-between px-4 py-4">
          <Link href={`/w/${slug}`} className="text-lg font-semibold">
            Nexora
          </Link>
          <span className="rounded-full bg-muted px-2 py-1 text-xs">{context.roleName}</span>
        </div>
        <div className="px-4 pb-3 text-sm text-muted-foreground">{context.workspace.name}</div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-3 md:block md:space-y-1 md:px-3">
          {items.map((item) => (
            <Link key={item.href} href={item.href} className="block rounded-lg px-3 py-2 text-sm hover:bg-accent">
              {item.label}
              {item.href.endsWith("/notifications") && unread > 0 ? ` (${unread})` : ""}
            </Link>
          ))}
        </nav>
        <form action={logoutAction} className="p-3">
          <button className="text-sm text-muted-foreground" type="submit">
            خروج
          </button>
        </form>
      </aside>
      <div className="min-w-0">
        <header className="flex items-center justify-between border-b border-border px-4 py-3 md:px-8">
          <form action={`/w/${slug}/search`} className="w-full max-w-md">
            <input
              name="q"
              placeholder="جستجو در پروژه‌ها، کارها و اعضا"
              className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm"
            />
          </form>
          <div className="mr-4 flex shrink-0 items-center gap-3">
            <ThemeToggle />
            <Link href="/account" className="text-sm">
              {context.user.name}
            </Link>
          </div>
        </header>
        <main className="px-4 py-6 md:px-8">{children}</main>
      </div>
    </div>
  );
}

function navItems(slug: string): Array<{ href: string; label: string; permission?: Permission }> {
  return [
    { href: `/w/${slug}`, label: "داشبورد" },
    { href: `/w/${slug}/projects`, label: "پروژه‌ها", permission: "projects.read" },
    { href: `/w/${slug}/tasks`, label: "کارهای من", permission: "tasks.read" },
    { href: `/w/${slug}/members`, label: "اعضا", permission: "members.read" },
    { href: `/w/${slug}/activity`, label: "فعالیت‌ها", permission: "workspace.read" },
    { href: `/w/${slug}/notifications`, label: "اعلان‌ها" },
    { href: `/w/${slug}/settings`, label: "تنظیمات", permission: "settings.manage" },
    { href: `/w/${slug}/settings/billing`, label: "اشتراک", permission: "billing.read" },
    { href: `/w/${slug}/settings/audit`, label: "گزارش امنیتی", permission: "audit.read" },
  ];
}
