import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";

import { ActionForm, SubmitButton } from "@/components/action-form";
import { ThemeToggle } from "@/components/theme-toggle";
import { PageSkeleton } from "@/components/ui/card";
import { fail, type ActionResult } from "@/lib/action";
import { getCurrentSession } from "@/lib/auth/session";
import { acceptInvitation, previewInvitation, rejectInvitation } from "@/services/invitations";

export default function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<div className="p-6"><PageSkeleton /></div>}>
      <Invite params={params} />
    </Suspense>
  );
}

async function accept(token: string): Promise<ActionResult> {
  "use server";
  try {
    const session = await getCurrentSession();
    if (!session?.user) redirect(`/login?next=/invite/${token}`);
    const result = await acceptInvitation(token, { id: session.user.id, email: session.user.email });
    redirect(`/w/${result.slug}`);
  } catch (error) {
    return fail(error);
  }
}

async function reject(token: string): Promise<ActionResult> {
  "use server";
  try {
    const session = await getCurrentSession();
    if (!session?.user) redirect(`/login?next=/invite/${token}`);
    await rejectInvitation(token, { id: session.user.id, email: session.user.email });
    return { ok: true, message: "دعوت رد شد." };
  } catch (error) {
    return fail(error);
  }
}

async function Invite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const session = await getCurrentSession();
  let preview: Awaited<ReturnType<typeof previewInvitation>> | null = null;
  let error: string | null = null;
  try {
    preview = await previewInvitation(token);
  } catch (caught) {
    error = caught instanceof Error ? "دعوت پیدا نشد." : "دعوت پیدا نشد.";
  }
  return (
    <main className="mx-auto max-w-lg px-5 py-16">
      <div className="mb-6 flex justify-end">
        <ThemeToggle />
      </div>
      <h1 className="text-2xl font-semibold">دعوت به فضای کاری</h1>
      {error || !preview ? <p className="mt-4 text-sm">{error}</p> : null}
      {preview ? (
        <div className="mt-4 space-y-2 text-sm leading-7">
          <p>فضا: {preview.workspaceName}</p>
          <p>نقش: {preview.roleName}</p>
          <p className="ltr-isolate">ایمیل دعوت: {preview.email}</p>
          {preview.expired ? <p>این دعوت منقضی یا بسته‌شده است.</p> : null}
        </div>
      ) : null}
      {!session?.user ? (
        <Link className="mt-6 inline-block text-sm" href={`/login?next=/invite/${token}`}>
          برای پاسخ، وارد شوید
        </Link>
      ) : preview && !preview.expired ? (
        <div className="mt-6 flex gap-3">
          <ActionForm action={accept.bind(null, token)}>
            <SubmitButton>پذیرفتن</SubmitButton>
          </ActionForm>
          <ActionForm action={reject.bind(null, token)}>
            <SubmitButton variant="outline">رد کردن</SubmitButton>
          </ActionForm>
        </div>
      ) : null}
    </main>
  );
}
