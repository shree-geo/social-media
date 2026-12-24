"use client";

import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";

import { useTheme } from "@/hooks/use-theme";
import { cx } from "@/lib/cx";
import { THEME_CHOICES, type ThemeChoice } from "@/lib/theme";

const OPTIONS: Record<ThemeChoice, { icon: LucideIcon; label: string }> = {
  light: { icon: Sun, label: "Light" },
  dark: { icon: Moon, label: "Dark" },
  system: { icon: Monitor, label: "Same as device" },
};

/** Where it sits decides the colours: on the business sidebar, on the admin sidebar, or on a plain page. */
const TONE = {
  nav: { idle: "text-nav-ink-muted hover:bg-nav-hover hover:text-nav-ink", on: "bg-nav-active text-nav-ink" },
  admin: { idle: "text-admin-nav-ink-muted hover:bg-admin-nav-hover hover:text-admin-nav-ink", on: "bg-admin-nav-active text-admin-nav-ink" },
  plain: { idle: "text-ink-muted hover:bg-sunken hover:text-ink", on: "bg-primary-soft text-primary" },
} as const;

export function ThemeSwitch({ tone = "plain", className }: { tone?: keyof typeof TONE; className?: string }) {
  const [choice, setChoice] = useTheme();
  return (
    <div role="group" aria-label="Colour theme" className={cx("inline-flex gap-0.5", className)}>
      {THEME_CHOICES.map((key) => {
        const { icon: Icon, label } = OPTIONS[key];
        const pressed = choice === key;
        return (
          <button
            key={key}
            type="button"
            aria-pressed={pressed}
            aria-label={label}
            title={label}
            onClick={() => setChoice(key)}
            className={cx("grid size-8 place-items-center rounded-control transition-colors", pressed ? TONE[tone].on : TONE[tone].idle)}
          >
            <Icon className="size-4" aria-hidden />
          </button>
        );
      })}
    </div>
  );
}
