import { ActionForm, SubmitButton } from "@/components/action-form";
import { Field, Input, Textarea } from "@/components/ui/field";
import { createWorkspaceAction } from "@/modules/workspace/actions";

export const metadata = { title: "فضای کاری تازه" };

export default function NewWorkspacePage() {
  return (
    <main className="mx-auto max-w-lg px-5 py-10">
      <h1 className="text-2xl font-semibold">فضای کاری تازه</h1>
      <p className="mt-2 text-sm leading-7 text-muted-foreground">نام فارسی است. نشانی فقط انگلیسی و برای آدرس استفاده می‌شود.</p>
      <ActionForm action={createWorkspaceAction} className="mt-6">
        <Field label="نام">
          <Input name="name" required />
        </Field>
        <Field label="نشانی">
          <Input name="slug" required dir="ltr" className="text-left" placeholder="studio" />
        </Field>
        <Field label="توضیح">
          <Textarea name="description" />
        </Field>
        <SubmitButton>ساخت فضا</SubmitButton>
      </ActionForm>
    </main>
  );
}
