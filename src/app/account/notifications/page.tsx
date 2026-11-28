import { Suspense } from "react";

import { ActionForm, SubmitButton } from "@/components/action-form";
import { PageSkeleton } from "@/components/ui/card";
import { requireUser } from "@/lib/auth/session";
import { updateNotificationPreferencesAction } from "@/modules/auth/actions";
import { getNotificationPreferences } from "@/services/users";

export const metadata = { title: "ترجیح اعلان‌ها" };

const fields = [
  ["emailInvitations", "ایمیل دعوت"],
  ["emailAssignments", "ایمیل واگذاری"],
  ["emailMentions", "ایمیل نام‌بردن"],
  ["emailComments", "ایمیل دیدگاه"],
  ["emailDeadlines", "ایمیل موعد"],
  ["inAppInvitations", "اعلان دعوت"],
  ["inAppAssignments", "اعلان واگذاری"],
  ["inAppMentions", "اعلان نام‌بردن"],
  ["inAppComments", "اعلان دیدگاه"],
  ["inAppDeadlines", "اعلان موعد"],
  ["inAppWorkspace", "اعلان فضای کاری"],
] as const;

export default function PreferencesPage() {
  return (
    <Suspense fallback={<div className="p-6"><PageSkeleton /></div>}>
      <Preferences />
    </Suspense>
  );
}

async function Preferences() {
  const session = await requireUser();
  const preferences = await getNotificationPreferences(session.user.id);
  return (
    <main className="mx-auto max-w-xl px-5 py-10">
      <h1 className="text-2xl font-semibold">ترجیح اعلان‌ها</h1>
      <ActionForm action={updateNotificationPreferencesAction} className="mt-6">
        {fields.map(([name, label]) => (
          <label key={name} className="flex items-center gap-2 text-sm">
            <input type="checkbox" name={name} defaultChecked={preferences[name]} />
            {label}
          </label>
        ))}
        <SubmitButton>ذخیره</SubmitButton>
      </ActionForm>
    </main>
  );
}
