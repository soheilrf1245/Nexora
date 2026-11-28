import Link from "next/link";
import { Suspense } from "react";

import { ActionForm, SubmitButton } from "@/components/action-form";
import { ThemeToggle } from "@/components/theme-toggle";
import { PageSkeleton } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/field";
import { requireUser } from "@/lib/auth/session";
import { updateProfileAction } from "@/modules/auth/actions";

export const metadata = { title: "حساب کاربری" };

export default function AccountPage() {
  return (
    <Suspense fallback={<div className="p-6"><PageSkeleton /></div>}>
      <Account />
    </Suspense>
  );
}

async function Account() {
  const session = await requireUser();
  return (
    <main className="mx-auto max-w-xl px-5 py-10">
      <h1 className="text-2xl font-semibold">پروفایل</h1>
      <div className="mt-3 flex gap-4 text-sm">
        <Link href="/account/security">امنیت</Link>
        <Link href="/account/sessions">نشست‌ها</Link>
        <Link href="/account/notifications">اعلان‌ها</Link>
        <Link href="/workspaces">فضاها</Link>
      </div>
      <ActionForm action={updateProfileAction} className="mt-6">
        <Field label="نام">
          <Input name="name" defaultValue={session.user.name} required />
        </Field>
        <Field label="درباره">
          <Textarea name="bio" defaultValue={session.user.bio ?? ""} />
        </Field>
        <Field label="منطقه زمانی">
          <Input name="timezone" defaultValue={session.user.timezone ?? "Asia/Tehran"} />
        </Field>
        <div className="space-y-1.5">
          <span className="text-sm font-medium">پوسته</span>
          <ThemeToggle name="theme" labelled />
        </div>
        <SubmitButton>ذخیره</SubmitButton>
      </ActionForm>
      <form className="mt-6" action="/api/v1/files?purpose=avatar" method="post" encType="multipart/form-data">
        <label className="text-sm font-medium">تصویر پروفایل</label>
        <input className="mt-2 block" name="file" type="file" accept="image/png,image/jpeg,image/webp" required />
        <button className="mt-3 rounded-lg bg-muted px-3 py-2 text-sm" type="submit">بارگذاری</button>
      </form>
    </main>
  );
}
