"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getEnv } from "@/config/env";
import { fail, type ActionResult } from "@/lib/action";
import { logger } from "@/lib/logger";
import { auth } from "@/lib/auth/auth";
import { requestMeta, requireUser } from "@/lib/auth/session";
import { recordAudit } from "@/services/audit";
import { deleteOwnAccount, updateNotificationPreferences, updateProfile } from "@/services/users";

const passwordSchema = z
  .string()
  .min(8, { error: "رمز عبور باید حداقل ۸ نویسه باشد." })
  .max(128)
  .regex(/[A-Za-z]/, { error: "رمز عبور باید حرف داشته باشد." })
  .regex(/[0-9]/, { error: "رمز عبور باید عدد داشته باشد." });

const registerSchema = z.object({
  name: z.string().trim().min(2, { error: "نام باید حداقل ۲ نویسه باشد." }).max(80),
  email: z.email({ error: "ایمیل معتبر نیست." }),
  password: passwordSchema,
});

function authMessage(error: unknown) {
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  if (message.includes("invalid email or password") || message.includes("invalid")) return "ایمیل یا رمز عبور درست نیست.";
  if (message.includes("not verified") || message.includes("verify")) return "ایمیل هنوز تأیید نشده است. صندوق ورودی را بررسی کنید.";
  if (message.includes("already") || message.includes("exist")) return "اگر این ایمیل تازه است، پیوند تأیید ارسال می‌شود.";
  return "انجام این درخواست ممکن نشد.";
}

export async function registerAction(formData: FormData): Promise<ActionResult> {
  try {
    const parsed = registerSchema.safeParse({
      name: formData.get("name"),
      email: formData.get("email"),
      password: formData.get("password"),
    });
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "اطلاعات معتبر نیست." };
    await auth.api.signUpEmail({
      body: { ...parsed.data, callbackURL: "/workspaces" },
      headers: await headers(),
    });
    redirect("/verify-email?sent=1");
  } catch (error) {
    return fail(error instanceof Error && !(error as { digest?: string }).digest ? new Error(authMessage(error)) : error);
  }
}

export async function loginAction(formData: FormData): Promise<ActionResult> {
  try {
    const email = String(formData.get("email") ?? "");
    const password = String(formData.get("password") ?? "");
    const next = String(formData.get("next") ?? "/workspaces");
    await auth.api.signInEmail({ body: { email, password }, headers: await headers() });
    const meta = await requestMeta();
    const session = await auth.api.getSession({ headers: await headers() });
    await recordAudit({
      actorId: session?.user.id,
      action: "auth.login",
      entityType: "user",
      entityId: session?.user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    redirect(next.startsWith("/") ? next : "/workspaces");
  } catch (error) {
    const digest = (error as { digest?: string }).digest;
    if (digest) return fail(error);
    logger.warn({ err: error }, "login failed");
    return { ok: false, message: authMessage(error) };
  }
}

export async function logoutAction() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/");
}

export async function forgotPasswordAction(formData: FormData): Promise<ActionResult> {
  try {
    const email = String(formData.get("email") ?? "");
    await auth.api.requestPasswordReset({
      body: { email, redirectTo: `${getEnv().APP_URL}/reset-password` },
      headers: await headers(),
    });
    return { ok: true, message: "اگر حسابی با این ایمیل وجود داشته باشد، پیوند بازیابی ارسال می‌شود." };
  } catch {
    return { ok: true, message: "اگر حسابی با این ایمیل وجود داشته باشد، پیوند بازیابی ارسال می‌شود." };
  }
}

export async function resetPasswordAction(formData: FormData): Promise<ActionResult> {
  try {
    const token = String(formData.get("token") ?? "");
    const password = passwordSchema.parse(formData.get("password"));
    await auth.api.resetPassword({ body: { token, newPassword: password }, headers: await headers() });
    redirect("/login?reset=1");
  } catch (error) {
    const result = fail(error);
    return result.ok ? result : { ok: false, message: "پیوند بازیابی معتبر نیست یا منقضی شده است." };
  }
}

export async function updateProfileAction(formData: FormData): Promise<ActionResult> {
  try {
    const session = await requireUser();
    await updateProfile(session.user.id, {
      name: String(formData.get("name") ?? ""),
      bio: String(formData.get("bio") ?? ""),
      timezone: String(formData.get("timezone") ?? "Asia/Tehran"),
      theme: String(formData.get("theme") ?? "system"),
    });
    return { ok: true, message: "پروفایل ذخیره شد." };
  } catch (error) {
    return fail(error);
  }
}

export async function changePasswordAction(formData: FormData): Promise<ActionResult> {
  try {
    await requireUser();
    const newPassword = passwordSchema.parse(formData.get("newPassword"));
    await auth.api.changePassword({
      body: {
        currentPassword: String(formData.get("currentPassword") ?? ""),
        newPassword,
        revokeOtherSessions: true,
      },
      headers: await headers(),
    });
    const session = await auth.api.getSession({ headers: await headers() });
    const meta = await requestMeta();
    await recordAudit({
      actorId: session?.user.id,
      action: "auth.password_changed",
      entityType: "user",
      entityId: session?.user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return { ok: true, message: "رمز عبور تغییر کرد و نشست‌های دیگر بسته شدند." };
  } catch (error) {
    logger.warn({ err: error }, "password change failed");
    return { ok: false, message: "رمز فعلی درست نیست یا رمز تازه شرایط لازم را ندارد." };
  }
}

export async function deleteAccountAction(formData: FormData): Promise<ActionResult> {
  try {
    const session = await requireUser();
    const confirmation = String(formData.get("confirmation") ?? "");
    if (confirmation !== "حذف حساب") return { ok: false, message: "برای تأیید، عبارت «حذف حساب» را بنویسید." };
    const meta = await requestMeta();
    await deleteOwnAccount(session.user.id, String(formData.get("password") ?? ""), meta);
    await auth.api.signOut({ headers: await headers() });
    redirect("/");
  } catch (error) {
    return fail(error);
  }
}

export async function updateNotificationPreferencesAction(formData: FormData): Promise<ActionResult> {
  try {
    const session = await requireUser();
    const flag = (name: string) => formData.get(name) === "on";
    await updateNotificationPreferences(session.user.id, {
      emailInvitations: flag("emailInvitations"),
      emailAssignments: flag("emailAssignments"),
      emailMentions: flag("emailMentions"),
      emailComments: flag("emailComments"),
      emailDeadlines: flag("emailDeadlines"),
      inAppInvitations: flag("inAppInvitations"),
      inAppAssignments: flag("inAppAssignments"),
      inAppMentions: flag("inAppMentions"),
      inAppComments: flag("inAppComments"),
      inAppDeadlines: flag("inAppDeadlines"),
      inAppWorkspace: flag("inAppWorkspace"),
    });
    return { ok: true, message: "ترجیح‌های اعلان ذخیره شد." };
  } catch (error) {
    return fail(error);
  }
}

export async function revokeSessionAction(token: string): Promise<ActionResult> {
  try {
    await requireUser();
    await auth.api.revokeSession({ body: { token }, headers: await headers() });
    return { ok: true, message: "نشست بسته شد." };
  } catch (error) {
    return fail(error);
  }
}
