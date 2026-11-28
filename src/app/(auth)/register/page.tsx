import Link from "next/link";

import { ActionForm, SubmitButton } from "@/components/action-form";
import { Field, Input } from "@/components/ui/field";
import { registerAction } from "@/modules/auth/actions";

export const metadata = { title: "ثبت‌نام" };

export default function RegisterPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5">
      <h1 className="text-2xl font-semibold">ساخت حساب</h1>
      <p className="mt-2 text-sm leading-7 text-muted-foreground">بعد از ثبت‌نام، پیوند تأیید به ایمیل شما فرستاده می‌شود.</p>
      <ActionForm action={registerAction} className="mt-6">
        <Field label="نام">
          <Input name="name" required minLength={2} />
        </Field>
        <Field label="ایمیل">
          <Input name="email" type="email" required />
        </Field>
        <Field label="رمز عبور">
          <Input name="password" type="password" required minLength={8} />
        </Field>
        <SubmitButton>ثبت‌نام</SubmitButton>
      </ActionForm>
      <Link href="/login" className="mt-6 text-sm">
        حساب دارید؟ وارد شوید
      </Link>
    </main>
  );
}
