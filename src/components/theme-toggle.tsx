"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

const options = [
  { value: "light", label: "روشن", icon: Sun },
  { value: "dark", label: "تیره", icon: Moon },
  { value: "system", label: "هماهنگ با دستگاه", icon: Monitor },
] as const;

export function ThemeToggle({ name, labelled = false }: { name?: string; labelled?: boolean }) {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const current = mounted ? (theme ?? "system") : "system";

  return (
    <div className="inline-flex rounded-lg border border-border bg-card p-0.5" role="group" aria-label="پوسته">
      {name ? <input type="hidden" name={name} value={current} /> : null}
      {options.map((option) => {
        const Icon = option.icon;
        const selected = current === option.value;
        return (
          <button
            key={option.value}
            type="button"
            title={option.label}
            aria-label={option.label}
            aria-pressed={selected}
            className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-md px-2 text-xs transition-colors ${
              selected ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => setTheme(option.value)}
          >
            <Icon className="size-4" aria-hidden />
            {labelled ? option.label : null}
          </button>
        );
      })}
    </div>
  );
}
