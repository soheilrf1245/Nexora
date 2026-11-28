import { Suspense } from "react";

import { PROJECT_TEMPLATES } from "@/config/labels";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { JalaliDatePicker } from "@/components/jalali-date-picker";
import { PageSkeleton } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/field";
import { createProjectAction } from "@/modules/work/actions";

export default function NewProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewProject params={params} />
    </Suspense>
  );
}

async function NewProject({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-semibold">پروژه جدید</h1>
      <ActionForm action={createProjectAction.bind(null, slug)} className="mt-6">
        <Field label="نام">
          <Input name="name" required />
        </Field>
        <Field label="توضیح">
          <Textarea name="description" />
        </Field>
        <Field label="رنگ">
          <Input name="color" type="color" defaultValue="#0f766e" className="h-10 w-20 p-1" />
        </Field>
        <Field label="مهلت شمسی">
          <JalaliDatePicker name="deadline" />
        </Field>
        <Field label="قالب">
          <select name="template" className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm">
            {Object.entries(PROJECT_TEMPLATES).map(([key, template]) => (
              <option key={key} value={key}>
                {template.label}
              </option>
            ))}
          </select>
        </Field>
        <SubmitButton>ساخت پروژه</SubmitButton>
      </ActionForm>
    </div>
  );
}
