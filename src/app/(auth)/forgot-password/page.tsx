import { ActionForm, SubmitButton } from "@/components/action-form";
import { Field, Input } from "@/components/ui/field";
import { forgotPasswordAction } from "@/modules/auth/actions";

export const metadata = { title: "بازیابی رمز عبور" };

export default function ForgotPasswordPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5">
      <h1 className="text-2xl font-semibold">بازیابی رمز عبور</h1>
      <ActionForm action={forgotPasswordAction} className="mt-6">
        <Field label="ایمیل">
          <Input name="email" type="email" required />
        </Field>
        <SubmitButton>ارسال پیوند</SubmitButton>
      </ActionForm>
    </main>
  );
}
