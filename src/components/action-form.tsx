"use client";

import { createContext, useContext, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action";

const PendingContext = createContext(false);

export function useFormPending() {
  return useContext(PendingContext);
}

export function ActionForm({
  action,
  children,
  className,
}: {
  action: (formData: FormData) => Promise<ActionResult<unknown> | void>;
  children: React.ReactNode;
  className?: string;
}) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  return (
    <PendingContext.Provider value={pending}>
      <form
        className={className}
        action={(formData) => {
          startTransition(async () => {
            const result = await action(formData);
            if (!result) return;
            setMessage(result.message ?? null);
            if (result.message) {
              if (result.ok) toast.success(result.message);
              else toast.error(result.message);
            }
          });
        }}
      >
        <fieldset disabled={pending} className="min-w-0 space-y-4 border-0 p-0">
          {children}
        </fieldset>
        {message ? <p className="mt-3 text-sm text-muted-foreground">{message}</p> : null}
      </form>
    </PendingContext.Provider>
  );
}

export function SubmitButton({ children, variant = "default" }: { children: React.ReactNode; variant?: "default" | "destructive" | "outline" | "secondary" }) {
  const pending = useFormPending();
  return (
    <Button type="submit" variant={variant} disabled={pending}>
      {pending ? "در حال انجام..." : children}
    </Button>
  );
}
