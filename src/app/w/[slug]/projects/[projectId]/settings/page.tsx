import { Suspense } from "react";

import { PROJECT_STATUS_LABELS } from "@/config/labels";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { JalaliDatePicker } from "@/components/jalali-date-picker";
import { PageSkeleton } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/field";
import { requireWorkspace } from "@/lib/auth/session";
import { deleteProjectAction, duplicateProjectAction, setProjectMembersAction, updateProjectAction } from "@/modules/work/actions";
import { listMembers } from "@/services/members";
import { getProject } from "@/services/projects";

export default function ProjectSettingsPage({ params }: { params: Promise<{ slug: string; projectId: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Settings params={params} />
    </Suspense>
  );
}

async function Settings({ params }: { params: Promise<{ slug: string; projectId: string }> }) {
  const { slug, projectId } = await params;
  const context = await requireWorkspace(slug);
  const [project, members] = await Promise.all([getProject(context.workspace.id, projectId), listMembers(context.workspace.id)]);
  const selected = new Set(project.members.map((member) => member.userId));
  return (
    <div className="max-w-2xl space-y-8">
      <h1 className="text-2xl font-semibold">تنظیمات پروژه</h1>
      <ActionForm action={updateProjectAction.bind(null, slug, projectId)}>
        <Field label="نام">
          <Input name="name" defaultValue={project.name} required />
        </Field>
        <Field label="توضیح">
          <Textarea name="description" defaultValue={project.description ?? ""} />
        </Field>
        <Field label="وضعیت">
          <select name="status" defaultValue={project.status} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm">
            {Object.entries(PROJECT_STATUS_LABELS).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
        </Field>
        <Field label="رنگ">
          <Input name="color" type="color" defaultValue={project.color} className="h-10 w-20 p-1" />
        </Field>
        <Field label="مهلت">
          <JalaliDatePicker name="deadline" />
        </Field>
        <SubmitButton>ذخیره</SubmitButton>
      </ActionForm>
      <ActionForm action={setProjectMembersAction.bind(null, slug, projectId)}>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">اعضای پروژه</legend>
          {members.map((member) => (
            <label key={member.userId} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="member" value={member.userId} defaultChecked={selected.has(member.userId)} />
              {member.user.name}
            </label>
          ))}
        </fieldset>
        <SubmitButton>ذخیره اعضا</SubmitButton>
      </ActionForm>
      <ActionForm action={duplicateProjectAction.bind(null, slug, projectId)}>
        <SubmitButton variant="outline">تکثیر پروژه</SubmitButton>
      </ActionForm>
      <ActionForm action={deleteProjectAction.bind(null, slug, projectId)}>
        <SubmitButton variant="destructive">حذف پروژه</SubmitButton>
      </ActionForm>
    </div>
  );
}
