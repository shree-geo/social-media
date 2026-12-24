# Stage 6: dark-mode toggle and Nepali UI (proposal, 2026-12-24)

Status: decisions made (next-intl, phase 1 first, I draft and the user reviews). 6a built and verified; 6b not started.

## What exists today
- Dark colours are one block in `styles/theme.css` inside `@media (prefers-color-scheme: dark)`. The user cannot choose; the device decides.
- Fonts already cover Devanagari (Mukta for text, Anek Devanagari for titles). Dates already show Bikram Sambat (`lib/dates.ts`).
- No translation system. `<html lang="en">`. About 170 component files hold English text written straight into the JSX.

## 6a Dark-mode toggle (small)
- Move the dark colours from the media query to `:root[data-theme="dark"]` so there is still one copy of each colour.
- A tiny script in `<head>` sets `data-theme` before the first paint (saved choice, else the device setting), so there is no white flash.
- A Light / Dark / System control in the sidebar footer of both apps and on the login and public pages. The choice is saved in the browser.
- No new dependency. Contrast script runs for both themes.

## 6b Nepali UI
Approach recommended: cookie-based language (no `/ne/` in the URLs, because the app is behind login and already client-rendered), a message file per language (`messages/en.json`, `messages/ne.json`), and one `t("key")` call in components. Plural and number formatting handled by the library.
- Language switch (English / नेपाली) next to the theme control; `<html lang>` follows it.
- Phase 1: shell, navigation, login and password pages, buttons and states shared by every page (Save, Cancel, Loading, empty and error panels), dashboard.
- Phase 2: inbox, leads, orders, customers. Phase 3: the rest, admin console last (internal staff).
- Optional later: Devanagari digits for numbers.
- Risk: roughly 170 files get touched. Each phase is committed on its own and the app stays usable in English throughout. Missing Nepali text falls back to English.

## Decisions needed
1. Translation tool: add `next-intl` (recommended, supports Next 16 and Server and Client components, handles plurals) or write a small own `t()` helper with no dependency.
2. Scope of the first Nepali pass: phase 1 only, then review, or all tenant pages before review.
3. Nepali wording: I draft it and the user (or a native reviewer) checks it before it ships; wording for business terms (lead, invoice, delivery) is the user's call.

## Decisions made (2026-12-24)
1. next-intl, the first library the Next docs list for i18n and the industry standard. 2. Phase 1 only before review. 3. I draft the Nepali; the user reviews and confirms business terms.

## 6a as built
- `lib/theme.ts` (choice, resolve, apply, save, and the pre-paint script string), `hooks/use-theme.ts` (useSyncExternalStore, follows the device while the choice is "system"), `components/molecules/theme-switch.tsx` (three icon buttons in a labelled group with pressed state: Light, Dark, Same as device; tones for the business sidebar, admin sidebar and plain pages).
- Dark colours moved from `@media (prefers-color-scheme: dark)` to `:root[data-theme="dark"]`; `color-scheme` follows. `check-contrast` now fails loudly if the dark block is missing (it had silently looked for the old media query).
- Pre-paint script in `<head>` of the root layout plus `suppressHydrationWarning` on `<html>`, as the Next guide "Preventing flash before hydration" describes.
- Placed in: business sidebar footer, phone More page, admin sidebar footer (and the admin phone header row), public site header (desktop; the phone menu has no switch yet).
- Side fix found on the way: six views showed their loading spinner with `isLoading`, which is false on the server and true in the browser, causing an intermittent "Hydration failed" console error on admin Emails and Overview. They now use `isPending` (same on both sides). Checked: ten reloads of admin pages with no hydration error; before the fix about every other load failed.
- Verified in Chrome: choice saved and restored after reload, switch works on public site, admin and business app, light and dark colours, "Same as device" follows the OS (dark here). Not checked: phone width (window will not resize), the browser tab colour (`themeColor` still follows the device only).
