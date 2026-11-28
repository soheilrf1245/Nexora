import Link from "next/link";
import { Suspense } from "react";

import { EmptyState, PageSkeleton } from "@/components/ui/card";
import { requireUser } from "@/lib/auth/session";
import { listWorkspaces } from "@/services/workspaces";

export const metadata = { title: "فضاهای کاری" };

export default function WorkspacesPage() {
  return (
    <Suspense fallback={<div className="p-6"><PageSkeleton /></div>}>
      <Workspaces />
    </Suspense>
  );
}

async function Workspaces() {
  const session = await requireUser();
  const memberships = await listWorkspaces(session.user.id);
  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">فضاهای کاری</h1>
        <Link href="/workspaces/new" className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground">
          فضای تازه
        </Link>
      </div>
      {memberships.length === 0 ? (
        <EmptyState title="هنوز فضایی ندارید" body="اولین فضای کاری را بسازید تا پروژه و اعضا را اضافه کنید." />
      ) : (
        <ul className="space-y-3">
          {memberships.map((membership) => (
            <li key={membership.id}>
              <Link href={`/w/${membership.workspace.slug}`} className="block rounded-xl border border-border bg-card p-4">
                <div className="font-medium">{membership.workspace.name}</div>
                <div className="text-sm text-muted-foreground">{membership.role.name}</div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
