import { headers } from "next/headers";
import { Suspense } from "react";

import { ActionForm, SubmitButton } from "@/components/action-form";
import { PageSkeleton } from "@/components/ui/card";
import { auth } from "@/lib/auth/auth";
import { requireUser } from "@/lib/auth/session";
import { formatJalali } from "@/lib/jalali";
import { revokeSessionAction } from "@/modules/auth/actions";

export const metadata = { title: "نشست‌ها" };

export default function SessionsPage() {
  return (
    <Suspense fallback={<div className="p-6"><PageSkeleton /></div>}>
      <Sessions />
    </Suspense>
  );
}

async function Sessions() {
  await requireUser();
  const sessions = await auth.api.listSessions({ headers: await headers() });
  const current = await auth.api.getSession({ headers: await headers() });
  return (
    <main className="mx-auto max-w-2xl px-5 py-10">
      <h1 className="text-2xl font-semibold">نشست‌های فعال</h1>
      <ul className="mt-4 space-y-3">
        {sessions.map((session) => (
          <li key={session.id} className="rounded-xl border border-border p-4 text-sm">
            <div>{session.userAgent ?? "دستگاه ناشناس"}</div>
            <div className="mt-1 text-muted-foreground">{session.ipAddress ?? "بدون IP"} · {formatJalali(session.createdAt, "Asia/Tehran", true)}</div>
            {session.token !== current?.session.token ? (
              <ActionForm action={revokeSessionAction.bind(null, session.token)} className="mt-3">
                <SubmitButton variant="outline">بستن نشست</SubmitButton>
              </ActionForm>
            ) : (
              <p className="mt-2 text-xs text-primary">نشست فعلی</p>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
