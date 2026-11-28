import { Suspense } from "react";

import { ActionForm, SubmitButton } from "@/components/action-form";
import { PageSkeleton } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
import { requireUser } from "@/lib/auth/session";
import { changePasswordAction, deleteAccountAction } from "@/modules/auth/actions";

export const metadata = { title: "امنیت حساب" };

export default function SecurityPage() {
  return (
    <Suspense fallback={<div className="p-6"><PageSkeleton /></div>}>
      <Security />
    </Suspense>
  );
}

async function Security() {
  await requireUser();
  return (
    <main className="mx-auto max-w-xl space-y-8 px-5 py-10">
      <h1 className="text-2xl font-semibold">امنیت</h1>
      <ActionForm action={changePasswordAction}>
        <Field label="رمز فعلی">
          <Input name="currentPassword" type="password" required />
        </Field>
        <Field label="رمز تازه">
          <Input name="newPassword" type="password" required minLength={8} />
        </Field>
        <SubmitButton>تغییر رمز</SubmitButton>
      </ActionForm>
      <section className="rounded-xl border border-destructive/40 p-4">
        <h2 className="font-semibold">حذف حساب</h2>
        <p className="mt-2 text-sm leading-7 text-muted-foreground">اگر مالک فضایی با عضو دیگر هستید، اول مالکیت را منتقل کنید.</p>
        <ActionForm action={deleteAccountAction} className="mt-4">
          <Field label="رمز عبور">
            <Input name="password" type="password" required />
          </Field>
          <Field label="عبارت تأیید">
            <Input name="confirmation" placeholder="حذف حساب" required />
          </Field>
          <SubmitButton variant="destructive">حذف حساب</SubmitButton>
        </ActionForm>
      </section>
    </main>
  );
}
