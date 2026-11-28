import { Suspense } from "react";

import { ActionForm, SubmitButton } from "@/components/action-form";
import { PageSkeleton } from "@/components/ui/card";
import { requireUser, requireWorkspace } from "@/lib/auth/session";
import { formatJalali } from "@/lib/jalali";
import { deleteNotification, listNotifications, markAllNotificationsRead, markNotificationRead } from "@/services/notifications";
import { fail, type ActionResult } from "@/lib/action";

export default function NotificationsPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Notifications params={params} />
    </Suspense>
  );
}

async function markRead(id: string): Promise<ActionResult> {
  "use server";
  try {
    const session = await requireUser();
    await markNotificationRead(session.user.id, id);
    return { ok: true, message: "خوانده شد." };
  } catch (error) {
    return fail(error);
  }
}

async function markAll(): Promise<ActionResult> {
  "use server";
  try {
    const session = await requireUser();
    await markAllNotificationsRead(session.user.id);
    return { ok: true, message: "همه خوانده شد." };
  } catch (error) {
    return fail(error);
  }
}

async function remove(id: string): Promise<ActionResult> {
  "use server";
  try {
    const session = await requireUser();
    await deleteNotification(session.user.id, id);
    return { ok: true, message: "حذف شد." };
  } catch (error) {
    return fail(error);
  }
}

async function Notifications({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const context = await requireWorkspace(slug);
  const data = await listNotifications(context.user.id, 1, 30);
  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">اعلان‌ها</h1>
        <ActionForm action={markAll}>
          <SubmitButton variant="outline">خواندن همه</SubmitButton>
        </ActionForm>
      </div>
      <ul className="mt-4 space-y-3">
        {data.items.length === 0 ? <li className="text-sm text-muted-foreground">اعلانی نیست.</li> : null}
        {data.items.map((item) => (
          <li key={item.id} className="rounded-xl border border-border p-4">
            <div className="font-medium">{item.title}</div>
            <p className="mt-1 text-sm leading-7">{item.body}</p>
            <div className="mt-1 text-xs text-muted-foreground">{formatJalali(item.createdAt, context.workspace.timezone, true)}</div>
            <div className="mt-3 flex gap-2">
              {!item.readAt ? (
                <ActionForm action={markRead.bind(null, item.id)}>
                  <SubmitButton variant="outline">خواندم</SubmitButton>
                </ActionForm>
              ) : null}
              <ActionForm action={remove.bind(null, item.id)}>
                <SubmitButton variant="destructive">حذف</SubmitButton>
              </ActionForm>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
