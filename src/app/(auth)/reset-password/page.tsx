import { Suspense } from "react";

import { ActionForm, SubmitButton } from "@/components/action-form";
import { Field, Input } from "@/components/ui/field";
import { resetPasswordAction } from "@/modules/auth/actions";

export const metadata = { title: "رمز تازه" };

export default function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  return (
    <Suspense fallback={<main className="mx-auto max-w-md px-5 py-16 text-sm text-muted-foreground">در حال بارگذاری...</main>}>
      <ResetForm searchParams={searchParams} />
    </Suspense>
  );
}

async function ResetForm({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const query = await searchParams;
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5">
      <h1 className="text-2xl font-semibold">انتخاب رمز تازه</h1>
      <ActionForm action={resetPasswordAction} className="mt-6">
        <input type="hidden" name="token" value={query.token ?? ""} />
        <Field label="رمز تازه">
          <Input name="password" type="password" required minLength={8} />
        </Field>
        <SubmitButton>ذخیره رمز</SubmitButton>
      </ActionForm>
    </main>
  );
}
