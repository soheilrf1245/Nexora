import Link from "next/link";
import { Suspense } from "react";

import { ActionForm, SubmitButton } from "@/components/action-form";
import { PageSkeleton } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/field";
import { requireWorkspace } from "@/lib/auth/session";
import { deleteWorkspaceAction, transferOwnershipAction, updateWorkspaceAction } from "@/modules/workspace/actions";
import { listMembers } from "@/services/members";

export default function SettingsPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Settings params={params} />
    </Suspense>
  );
}

async function Settings({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const context = await requireWorkspace(slug);
  const members = await listMembers(context.workspace.id);
  const links = ["members", "roles", "invitations", "billing", "audit"].map((item) => ({
    href: `/w/${slug}/settings/${item}`,
    label: { members: "اعضا", roles: "نقش‌ها", invitations: "دعوت‌ها", billing: "اشتراک", audit: "گزارش امنیتی" }[item],
  }));
  return (
    <div className="max-w-2xl space-y-8">
      <h1 className="text-2xl font-semibold">تنظیمات فضا</h1>
      <div className="flex flex-wrap gap-2 text-sm">
        {links.map((link) => (
          <Link key={link.href} href={link.href} className="rounded-lg border border-border px-3 py-2">
            {link.label}
          </Link>
        ))}
      </div>
      <ActionForm action={updateWorkspaceAction.bind(null, slug)}>
        <Field label="نام">
          <Input name="name" defaultValue={context.workspace.name} required />
        </Field>
        <Field label="توضیح">
          <Textarea name="description" defaultValue={context.workspace.description ?? ""} />
        </Field>
        <Field label="منطقه زمانی">
          <Input name="timezone" defaultValue={context.workspace.timezone} />
        </Field>
        <SubmitButton>ذخیره</SubmitButton>
      </ActionForm>
      <form action={`/api/v1/files?workspace=${slug}&purpose=logo`} method="post" encType="multipart/form-data" className="space-y-2">
        <label className="text-sm font-medium">نشان فضا</label>
        <input name="file" type="file" accept="image/png,image/jpeg,image/webp" required />
        <button className="rounded-lg bg-muted px-3 py-2 text-sm" type="submit">بارگذاری نشان</button>
      </form>
      {context.roleKey === "OWNER" ? (
        <section className="space-y-3 rounded-xl border border-border p-4">
          <h2 className="font-semibold">انتقال مالکیت</h2>
          {members.filter((member) => member.userId !== context.user.id).map((member) => (
            <ActionForm key={member.id} action={transferOwnershipAction.bind(null, slug, member.userId)}>
              <SubmitButton variant="outline">انتقال به {member.user.name}</SubmitButton>
            </ActionForm>
          ))}
          <ActionForm action={deleteWorkspaceAction.bind(null, slug)}>
            <SubmitButton variant="destructive">حذف فضای کاری</SubmitButton>
          </ActionForm>
        </section>
      ) : null}
    </div>
  );
}
