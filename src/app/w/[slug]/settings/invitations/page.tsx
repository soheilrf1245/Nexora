import { Suspense } from "react";

import { ROLE_LABELS, SYSTEM_ROLES } from "@/config/permissions";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { PageSkeleton } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
import { requireWorkspace } from "@/lib/auth/session";
import { formatJalali } from "@/lib/jalali";
import { cancelInvitationAction, inviteMemberAction, resendInvitationAction } from "@/modules/workspace/actions";
import { listInvitations } from "@/services/invitations";

export default function InvitationsPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Invitations params={params} />
    </Suspense>
  );
}

async function Invitations({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const context = await requireWorkspace(slug);
  const invitations = await listInvitations(context.workspace.id);
  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold">دعوت‌ها</h1>
      <ActionForm action={inviteMemberAction.bind(null, slug)}>
        <Field label="ایمیل">
          <Input name="email" type="email" required />
        </Field>
        <Field label="نقش">
          <select name="role" className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm">
            {SYSTEM_ROLES.filter((role) => role !== "OWNER").map((role) => (
              <option key={role} value={role}>{ROLE_LABELS[role]}</option>
            ))}
          </select>
        </Field>
        <SubmitButton>ارسال دعوت</SubmitButton>
      </ActionForm>
      <ul className="space-y-3">
        {invitations.map((invitation) => (
          <li key={invitation.id} className="rounded-xl border border-border p-4 text-sm">
            <div className="ltr-isolate">{invitation.email}</div>
            <div className="mt-1 text-muted-foreground">
              {invitation.role.name} · {invitation.status} · {formatJalali(invitation.expiresAt, context.workspace.timezone)}
            </div>
            <div className="mt-3 flex gap-2">
              <ActionForm action={resendInvitationAction.bind(null, slug, invitation.id)}>
                <SubmitButton variant="outline">ارسال دوباره</SubmitButton>
              </ActionForm>
              <ActionForm action={cancelInvitationAction.bind(null, slug, invitation.id)}>
                <SubmitButton variant="outline">لغو</SubmitButton>
              </ActionForm>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
