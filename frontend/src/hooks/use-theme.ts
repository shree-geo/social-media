"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";

import { applyTheme, DEFAULT_CHOICE, readChoice, saveChoice, type ThemeChoice } from "@/lib/theme";

function subscribe(onChange: () => void) {
  window.addEventListener("themechange", onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener("themechange", onChange);
    window.removeEventListener("storage", onChange);
  };
}

function watchPage(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

/** Whether the page is dark right now, whatever the reason: the saved choice, or the device. */
export function useIsDark(): boolean {
  return useSyncExternalStore(watchPage, () => document.documentElement.dataset.theme === "dark", () => false);
}

/** The saved choice, a setter, and live following of the device setting while the choice is "system". */
export function useTheme(): [ThemeChoice, (choice: ThemeChoice) => void] {
  const choice = useSyncExternalStore(subscribe, readChoice, () => DEFAULT_CHOICE);

  useEffect(() => {
    if (choice !== "system") return;
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const follow = () => applyTheme("system");
    query.addEventListener("change", follow);
    return () => query.removeEventListener("change", follow);
  }, [choice]);

  const set = useCallback((next: ThemeChoice) => saveChoice(next), []);
  return [choice, set];
}
