import Link from "next/link";
import { Suspense } from "react";

import { ActionForm, SubmitButton } from "@/components/action-form";
import { GoogleSignIn } from "@/components/google-sign-in";
import { Field, Input } from "@/components/ui/field";
import { getEnv } from "@/config/env";
import { loginAction } from "@/modules/auth/actions";

export const metadata = { title: "ورود" };

export default function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string }> }) {
  return (
    <Suspense fallback={<main className="mx-auto max-w-md px-5 py-16 text-sm text-muted-foreground">در حال بارگذاری...</main>}>
      <LoginForm searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginForm({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string }> }) {
  const query = await searchParams;
  const google = Boolean(getEnv().GOOGLE_CLIENT_ID && getEnv().GOOGLE_CLIENT_SECRET);
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5">
      <h1 className="text-2xl font-semibold">ورود به Nexora</h1>
      <p className="mt-2 text-sm leading-7 text-muted-foreground">اگر ایمیل را تأیید نکرده‌اید، ابتدا صندوق ورودی را ببینید.</p>
      {query.reset ? <p className="mt-3 text-sm text-primary">رمز عبور تغییر کرد. حالا وارد شوید.</p> : null}
      <ActionForm action={loginAction} className="mt-6">
        <input type="hidden" name="next" value={query.next ?? "/workspaces"} />
        <Field label="ایمیل">
          <Input name="email" type="email" autoComplete="email" required />
        </Field>
        <Field label="رمز عبور">
          <Input name="password" type="password" autoComplete="current-password" required />
        </Field>
        <SubmitButton>ورود</SubmitButton>
      </ActionForm>
      {google ? <GoogleSignIn /> : null}
      <div className="mt-6 flex justify-between text-sm">
        <Link href="/forgot-password">فراموشی رمز عبور</Link>
        <Link href="/register">ساخت حساب</Link>
      </div>
    </main>
  );
}
