"use client";

import { useState } from "react";

export function GoogleSignIn() {
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <div className="mt-4">
      <button
        className="w-full rounded-lg border border-border px-4 py-2 text-sm"
        type="button"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          setMessage(null);
          try {
            const response = await fetch("/api/auth/sign-in/social", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ provider: "google", callbackURL: "/workspaces" }),
            });
            const payload = (await response.json()) as { url?: string };
            if (payload.url) {
              window.location.assign(payload.url);
              return;
            }
            setMessage("ورود با Google انجام نشد.");
          } catch {
            setMessage("ورود با Google انجام نشد.");
          } finally {
            setPending(false);
          }
        }}
      >
        {pending ? "در حال انتقال..." : "ورود با Google"}
      </button>
      {message ? <p className="mt-2 text-center text-sm text-destructive">{message}</p> : null}
    </div>
  );
}
