/**
 * Light / dark / follow-the-device. The choice is saved in the browser; `data-theme` on <html> is
 * what the colours in styles/theme.css react to. THEME_SCRIPT runs before the first paint (see
 * app/layout.tsx) so a returning visitor never sees a flash of the wrong theme.
 */
export type ThemeChoice = "light" | "dark" | "system";
export const THEME_KEY = "theme";
export const THEME_CHOICES: ThemeChoice[] = ["light", "dark", "system"];

export function readChoice(): ThemeChoice {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === "light" || saved === "dark" ? saved : "system";
  } catch {
    return "system";
  }
}

export function resolveTheme(choice: ThemeChoice): "light" | "dark" {
  if (choice !== "system") return choice;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function applyTheme(choice: ThemeChoice) {
  document.documentElement.dataset.theme = resolveTheme(choice);
}

export function saveChoice(choice: ThemeChoice) {
  try {
    if (choice === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, choice);
  } catch {
    // Private mode: the choice lasts until the page is closed.
  }
  applyTheme(choice);
  window.dispatchEvent(new Event("themechange"));
}

/** Same rules as above, as a string for the inline script in <head>. */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");var d=t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light"}catch(e){}`;
