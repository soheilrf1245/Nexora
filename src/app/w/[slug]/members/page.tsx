import { Suspense } from "react";

import { SYSTEM_ROLES, ROLE_LABELS } from "@/config/permissions";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { PageSkeleton } from "@/components/ui/card";
import { requireWorkspace } from "@/lib/auth/session";
import { removeMemberAction, updateMemberRoleAction } from "@/modules/workspace/actions";
import { listMembers } from "@/services/members";

export default function MembersPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Members params={params} />
    </Suspense>
  );
}

async function Members({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const context = await requireWorkspace(slug);
  const members = await listMembers(context.workspace.id);
  return (
    <div>
      <h1 className="text-2xl font-semibold">اعضا</h1>
      <ul className="mt-4 space-y-3">
        {members.map((member) => (
          <li key={member.id} className="rounded-xl border border-border p-4">
            <div className="font-medium">{member.user.name}</div>
            <div className="text-sm text-muted-foreground ltr-isolate">{member.user.email}</div>
            <div className="mt-3 flex flex-wrap gap-2">
              {member.role.key === "OWNER" ? (
                <span className="text-sm">{ROLE_LABELS.OWNER}</span>
              ) : (
                SYSTEM_ROLES.filter((role) => role !== "OWNER").map((role) =>
                  member.role.key === role ? (
                    <span key={role} className="rounded-lg bg-muted px-3 py-1 text-xs">{ROLE_LABELS[role]}</span>
                  ) : (
                    <ActionForm key={role} action={updateMemberRoleAction.bind(null, slug, member.userId, role)}>
                      <SubmitButton variant="outline">{ROLE_LABELS[role]}</SubmitButton>
                    </ActionForm>
                  ),
                )
              )}
              {member.role.key !== "OWNER" ? (
                <ActionForm action={removeMemberAction.bind(null, slug, member.userId)}>
                  <SubmitButton variant="destructive">حذف</SubmitButton>
                </ActionForm>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
