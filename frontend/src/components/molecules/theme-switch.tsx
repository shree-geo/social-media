"use client";

import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { useIsDark, useTheme } from "@/hooks/use-theme";
import { cx } from "@/lib/cx";
import { THEME_CHOICES, type ThemeChoice } from "@/lib/theme";

const OPTIONS: Record<ThemeChoice, { icon: LucideIcon; label: string }> = {
  light: { icon: Sun, label: "Light" },
  dark: { icon: Moon, label: "Dark" },
  system: { icon: Monitor, label: "Same as device" },
};

/** Where it sits decides the colours: on a sidebar or on a plain page. */
export const SWITCH_TONE = {
  nav: { idle: "text-nav-ink-muted hover:bg-nav-hover hover:text-nav-ink", on: "bg-nav-active text-nav-ink" },
  plain: { idle: "text-ink-muted hover:bg-sunken hover:text-ink", on: "bg-primary-soft text-primary" },
} as const;

export type ThemeLabels = { group: string } & Record<ThemeChoice, string>;

/** The switch's names in the chosen language. Only call this inside the translated part of the app. */
export function useThemeLabels(): ThemeLabels {
  const t = useTranslations("States");
  return { group: t("themeGroup"), light: t("themeLight"), dark: t("themeDark"), system: t("themeSystem") };
}

export function ThemeSwitch({ tone = "plain", className, labels }: { tone?: keyof typeof SWITCH_TONE; className?: string; labels?: ThemeLabels }) {
  const [choice, setChoice] = useTheme();
  return (
    <div role="group" aria-label={labels?.group ?? "Colour theme"} className={cx("inline-flex gap-0.5", className)}>
      {THEME_CHOICES.map((key) => {
        const { icon: Icon } = OPTIONS[key];
        const label = labels?.[key] ?? OPTIONS[key].label;
        const pressed = choice === key;
        return (
          <button
            key={key}
            type="button"
            aria-pressed={pressed}
            aria-label={label}
            title={label}
            onClick={() => setChoice(key)}
            className={cx("grid size-8 place-items-center rounded-control transition-colors", pressed ? SWITCH_TONE[tone].on : SWITCH_TONE[tone].idle)}
          >
            <Icon className="size-4" aria-hidden />
          </button>
        );
      })}
    </div>
  );
}

/** Sun and moon switch: the website and log in pages. The knob follows `data-theme` in CSS, so it is right before the script loads. */
export function DarkSwitch({ className }: { className?: string }) {
  const t = useTranslations("Common");
  const [, setChoice] = useTheme();
  const dark = useIsDark();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={t("darkMode")}
      onClick={() => setChoice(dark ? "light" : "dark")}
      className={cx("group inline-flex min-h-11 items-center rounded-full", className)}
    >
      <span className="block h-8 w-13.5 rounded-full border border-line-strong bg-site-quiet p-0.75 transition-colors group-hover:border-ink">
        <span className="grid size-6 place-items-center rounded-full bg-ink text-site transition-transform [[data-theme=dark]_&]:translate-x-5.5">
          <Sun className="size-4 [[data-theme=dark]_&]:hidden" aria-hidden />
          <Moon className="hidden size-4 [[data-theme=dark]_&]:block" aria-hidden />
        </span>
      </span>
    </button>
  );
}
