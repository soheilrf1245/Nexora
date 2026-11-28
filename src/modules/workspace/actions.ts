"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { z } from "zod";

import { PERMISSIONS } from "@/config/permissions";
import { fail, type ActionResult } from "@/lib/action";
import { assertPermission, requestMeta, requireUser, requireWorkspace } from "@/lib/auth/session";
import { isSlug } from "@/lib/utils";
import { cancelInvitation, inviteMember, resendInvitation } from "@/services/invitations";
import { removeMember, updateMemberRole } from "@/services/members";
import { createWorkspace, deleteWorkspace, transferOwnership, updateWorkspace } from "@/services/workspaces";

const workspaceSchema = z.object({
  name: z.string().trim().min(2, { error: "نام فضای کاری کوتاه است." }).max(80),
  slug: z.string().trim().refine(isSlug, { error: "نشانی فقط با حروف کوچک انگلیسی، عدد و خط تیره نوشته می‌شود." }),
  description: z.string().trim().max(500).optional(),
});

export async function createWorkspaceAction(formData: FormData): Promise<ActionResult> {
  try {
    const session = await requireUser();
    const parsed = workspaceSchema.safeParse({
      name: formData.get("name"),
      slug: formData.get("slug"),
      description: String(formData.get("description") ?? ""),
    });
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "اطلاعات معتبر نیست." };
    const workspace = await createWorkspace(session.user.id, parsed.data);
    redirect(`/w/${workspace.slug}`);
  } catch (error) {
    return fail(error);
  }
}

export async function updateWorkspaceAction(slug: string, formData: FormData): Promise<ActionResult> {
  try {
    const context = await requireWorkspace(slug);
    assertPermission(context, PERMISSIONS.WORKSPACE_UPDATE);
    await updateWorkspace(context, {
      name: String(formData.get("name") ?? ""),
      description: String(formData.get("description") ?? ""),
      timezone: String(formData.get("timezone") ?? "Asia/Tehran"),
    });
    revalidatePath(`/w/${slug}`);
    return { ok: true, message: "فضای کاری ذخیره شد." };
  } catch (error) {
    return fail(error);
  }
}

export async function deleteWorkspaceAction(slug: string): Promise<ActionResult> {
  try {
    const context = await requireWorkspace(slug);
    assertPermission(context, PERMISSIONS.WORKSPACE_DELETE);
    await deleteWorkspace(context);
    redirect("/workspaces");
  } catch (error) {
    return fail(error);
  }
}

export async function transferOwnershipAction(slug: string, userId: string): Promise<ActionResult> {
  try {
    const context = await requireWorkspace(slug);
    const meta = await requestMeta();
    await transferOwnership(context, userId, meta);
    revalidatePath(`/w/${slug}`);
    return { ok: true, message: "مالکیت منتقل شد." };
  } catch (error) {
    return fail(error);
  }
}

export async function inviteMemberAction(slug: string, formData: FormData): Promise<ActionResult> {
  try {
    const context = await requireWorkspace(slug);
    assertPermission(context, PERMISSIONS.MEMBERS_INVITE);
    const meta = await requestMeta();
    await inviteMember(
      context,
      { email: String(formData.get("email") ?? ""), roleKey: String(formData.get("role") ?? "MEMBER") },
      meta,
    );
    revalidatePath(`/w/${slug}/settings/invitations`);
    return { ok: true, message: "دعوت ثبت شد و ایمیل در صف ارسال قرار گرفت." };
  } catch (error) {
    return fail(error);
  }
}

export async function resendInvitationAction(slug: string, invitationId: string): Promise<ActionResult> {
  try {
    const context = await requireWorkspace(slug);
    assertPermission(context, PERMISSIONS.MEMBERS_INVITE);
    await resendInvitation(context, invitationId);
    return { ok: true, message: "دعوت دوباره ارسال شد." };
  } catch (error) {
    return fail(error);
  }
}

export async function cancelInvitationAction(slug: string, invitationId: string): Promise<ActionResult> {
  try {
    const context = await requireWorkspace(slug);
    assertPermission(context, PERMISSIONS.MEMBERS_INVITE);
    await cancelInvitation(context, invitationId);
    revalidatePath(`/w/${slug}/settings/invitations`);
    return { ok: true, message: "دعوت لغو شد." };
  } catch (error) {
    return fail(error);
  }
}

export async function updateMemberRoleAction(slug: string, userId: string, roleKey: string): Promise<ActionResult> {
  try {
    const context = await requireWorkspace(slug);
    assertPermission(context, PERMISSIONS.MEMBERS_UPDATE_ROLE);
    const meta = await requestMeta();
    await updateMemberRole(context, userId, roleKey, meta);
    revalidatePath(`/w/${slug}/members`);
    return { ok: true, message: "نقش عضو تغییر کرد." };
  } catch (error) {
    return fail(error);
  }
}

export async function removeMemberAction(slug: string, userId: string): Promise<ActionResult> {
  try {
    const context = await requireWorkspace(slug);
    assertPermission(context, PERMISSIONS.MEMBERS_REMOVE);
    const meta = await requestMeta();
    await removeMember(context, userId, meta);
    revalidatePath(`/w/${slug}/members`);
    return { ok: true, message: "عضو حذف شد." };
  } catch (error) {
    return fail(error);
  }
}
