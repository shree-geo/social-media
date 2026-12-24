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
Approach recommended: cookie-based language (no `/ne/` in the URLs, because the app is behind login and already client-rendered), a folder per language with one file per feature (`locales/en/<feature>.json`, `locales/ne/<feature>.json`; see `stage-6b-split-messages.md`), and one `t("key")` call in components. Plural and number formatting handled by the library.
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

## 6b decisions to confirm before building (2026-12-24)
1. Library: `next-intl` (approved). Added to `frontend/package.json` and the lockfile (dependency change, already approved).
2. Language is chosen by a `locale` cookie, no language in the URL (user's wish). Decision still open: confirm the cookie is safe with `cacheComponents` by a throwaway test build in a copy of the app (not the repo). Go to `/ne/...` only if the test shows a large cost.
3. Cookie is read on the server only inside two scoped layouts, the signed-in app (`(tenant)`) and the login pages (`(auth)`), each wrapped in its own `Suspense`. The public site and admin console stay English and untouched in phase 1.
4. Files added: `src/i18n/request.ts` (cookie, default `en`), `locales/<language>/<feature>.json` (split plan in `stage-6b-split-messages.md`), `components/intl-scope.tsx` (Suspense plus `NextIntlClientProvider`), `next.config.ts` wrapped with the plugin.
5. Missing Nepali text falls back to English; `<html lang>` follows the cookie only inside the scoped layouts.
6. Language switch (English / नेपाली) sits next to the theme switch in the business sidebar footer, the phone More page and the login pages; it sets the cookie and refreshes.
7. Phase 1 text only: shell and navigation, login and password pages, shared buttons and states, dashboard. I draft the Nepali; the user reviews it and confirms business terms (lead, invoice, delivery) before it ships.
8. Verify: ESLint, tsc, production build, a check that English pages are unchanged, switching language in Chrome, reload keeps it, no hydration errors.
9. Commit after the user's yes, one commit per phase.

## 6b phase 1 as built (2026-12-24)
- Cookie test first, in a throwaway copy of the app: the build passed with `cacheComponents` on; public pages stay static and cached; `/login` first byte 4 to 12 ms with the cookie read; setting `locale=ne` switched the language. So the cookie approach was kept (no `/ne/` URLs).
- `next-intl` 4.17 added. `i18n/request.ts` reads the `locale` cookie (default `en`) and merges the Nepali files over the English ones (first built as two single files `messages/en.json` and `messages/ne.json`, being split into `locales/` per `stage-6b-split-messages.md`), so untranslated text shows in English. `components/intl-scope.tsx` (Suspense plus provider plus `LangSync` that sets `<html lang>`) wraps three layouts only: `(tenant)`, `(auth)`, and `(platform)/admin` (the admin one is only for the shared login screens). The public site, root error and not-found pages, and the toast provider are outside it and stay English.
- The language switch (English / नेपाली) is in the business sidebar footer, the phone More page and every login page. It writes the cookie in the browser and refreshes the page. A server action was tried first and Next refused it behind the nginx proxy (`x-forwarded-host` is `frontend_upstream`, the browser origin is `localhost:8095`), so the setting is done client-side instead. The cookie is not a secret.
- Translated: sidebar and navigation (labels, group headings, roles, "Theme", "Language", log out), More page, login, forgot, reset, set, verify and change-password screens (incl. validation messages and the left brand panel and help line), shared states (Loading, Show more, Close, pager, show/hide password, breadcrumbs, theme switch names) and the dashboard top half (greeting, subscription notice, Needs you now, setup steps, period chips, weekday).
- Not yet translated (phase 2 and later): the Sales and report cards on the dashboard, inbox, leads, orders, customers, deliveries, payments and the rest of the tenant pages; admin console; public site; toasts; root error and not-found pages; messages that come from the server (API errors); month names in Bikram Sambat dates (still "Poush").
- Messages: 198 keys in each language, equal sets. Nepali is my draft; the user reviews it, and decides the business terms: Lead = सम्भावित ग्राहक, Follow-up = फलोअप, Order = अर्डर, Invoice = इन्भ्वाइस, Delivery = डेलिभरी, Payments = भुक्तानी, Products = सामान.
- Verified: ESLint, tsc, production build; in Chrome the switch works both ways, the choice survives reload, `<html lang>` follows, English pages unchanged, no console errors (hydration or missing message) across repeated reloads of dashboard, orders, login and admin login.
