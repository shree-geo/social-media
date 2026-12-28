# Stage 6b phase 3: translate the rest of the app

Goal: every screen that is still English gets Nepali, using the same pattern as phase 2
(`locales/<lang>/<feature>.json`, one `useTranslations`, shared words via `useLabels`).
Wording review by the user happens once, after phase 3 is done.

Rules carried over: no barrel files, small steps with one commit each after the user's yes,
Rs. stays, server error text stays English, keys in code and words in locale files.

## Steps (about 2,900 lines in the tenant app, then admin and public)
- 3a Deliveries, payments and the shared `components/fulfilment.tsx` (delivery, payment, void dialogs).
- 3b Products (list, add product, variants, photo picker, extras).
- 3c Channels (list, WhatsApp wizard, Messenger wizard and its parts).
- 3d Staff, settings, business details, account, security panel.
- 3e Activity, follow-ups, not-sent, tenant error and loading pages, small leftovers (quick chip, side box).
- 3f Admin console (tenants, plans, overview, emails, deliveries, settings, dialogs).
- 3g Public site, login card, contact form, toasts, root error pages, browser-tab titles.

3f and 3g sit outside the language scope today (`IntlScope` wraps tenant, auth and admin only).
Before 3g I will ask whether the public site should get a language switch and how.

## Each step
Plan note here ("as built"), locale files, `NAMESPACES`, lint, tsc, `npm run check:locales`,
production build, Chrome check in both languages, tracker row, then ask before committing.

## 3a as built
- `locales/*/{fulfilment,deliveries,payments}.json`; `Labels.DeliveryAction` and `useLabels().deliveryAction`.
- `components/fulfilment.tsx` uses a local `useErrorText()` (server message as sent, our fallback translated).
- Removed unused English maps from `lib/sales.ts`: delivery action/method/status, payment method, source and lead labels.
- Not seen on screen (needs data): the void-payment dialog and the delivery status buttons on a live delivery; both use the same keys as the dialogs that were checked.

## 3b as built
- `locales/*/products.json`; `Labels.Unit` (pcs, set, pair, box, kg, m, litre) and `useLabels().unit`.
- `lib/products.ts` now returns message keys: `stockState().label` (`stock_out`, `stock_low`) and `photoProblem()` (`photoType`, `photoSize`); `PhotoUploadFailed` carries only the server `reason`.
- Data that stays as stored: product and option names, tax-rate names ("VAT 13%"), and the "Default" option name saved when a product has no named option (so saved data does not depend on the screen language).
- Chrome console showed only an error from a browser extension, none from the app.

## 3c as built
- `locales/*/channels.json` (`Channels`) and `locales/*/connect.json` (`Connect`, with `Connect.wa`, `Connect.messenger`, `Connect.instagram` groups).
- `hooks/use-setup-error.ts`: setup errors by server code (`err_<code>`), unknown codes show the server text. `SETUP_ERRORS` left `lib/channels.ts`; `lib/page-channel.ts` keeps only its two types (the `COPY` text moved to messages).
- Plurals ("1 Page / 2 Pages") use ICU in the message, not code.
- Seen in Chrome (Nepali): channels list, WhatsApp and Instagram connect pages. Messenger shares the same parts as Instagram. The later wizard steps (choose pages, connecting, test) need a real Meta login and were not run.
- Page titles in the browser tab (`metadata`) stay English.

## 3d as built
- `locales/*/{staff,settings,account,login-card}.json` (`Staff`, `Settings`, `Account` + `Security`, `LoginCard`); `Labels.RoleHint` for the role descriptions. Role names reuse the existing `Roles` messages via `useRoleName()`.
- `lib/staff.ts` now only lists the role codes. `components/login-card.tsx` and `components/security-panel.tsx` are shared with the admin console, so admin screens that use them already show Nepali when that language is chosen (the rest of admin stays English until 3f).
- Checked in Chrome (Nepali): staff list and add form, settings (business details, orders, follow-up rules), account. Not clicked: edit/reset/disable buttons, the two-step setup flow.
- Business details toast: title and text are translated before they are handed to the toast, so the toast needs no language of its own.

## 3e as built
- `locales/*/{audit,followups,not-sent}.json`; `hooks/use-audit.ts` (`useAuditText`: action names, group names, words in change lines). `lib/audit.ts` keeps the data rules; `lib/followups.ts` lost its English kind labels.
- Unknown audit actions show the code made readable; unknown field names in change lines show the code made readable (English). Only common field names have Nepali words so far.
- `ErrorPanel` is shared with pages outside the language scope, so it takes `retryLabel` and `referenceLabel` as props (English defaults). The tenant `error.tsx` passes translated words (`States.pageError`, `tryAgain`, `referenceLabel`, `goHome`).
- Server-written text stays as sent: why a message was not delivered, and the "24 hours have passed" note.
- Quick chip, side box and loading page have no words of their own.

## 3f as built
- Three files: `admin.json` (shell, overview, lists, settings, account), `admin-business.json` (business page, history lines, all dialogs), `admin-forms.json` (add business, new package, emails, failed incoming).
- `Labels` gained SubscriptionStatus, BillingCycle, PlanLimit, EmailKind, PlatformRole. `lib/platform.ts` now only keeps the codes (`CYCLES`, `LIMIT_KEYS`, `SUBSCRIPTION_PAYMENT_METHODS`); `useAdminText` gives dates, time left, history lines and the error fallback.
- Form checks (zod) are built inside the component so their messages follow the screen language.
- Server-written text stays as sent (error messages, email send errors, webhook error text). Business and package names are data.
- Not seen in a browser: every page behind the super-admin login. Verified by lint, types, locale check and the production build only.

## 3g plan (public site and leftovers) - split in three commits
- 3g-1 public pages: wrap `(site)` layout in `IntlScope`; header/footer/nav, ContactBand, PageIntro, contact cards and phone/email lines; home, about, contact pages. Language switch (existing `LanguageSwitch`) in the site header and in the phone menu and footer. Files: `site.json`, `site-pages.json`.
- 3g-2 legal pages (privacy, terms, data deletion, about 470 lines): see the decision below.
- 3g-3 leftovers: toast close/notification labels, suspended notice, shared table/pager words, tab titles via `generateMetadata` reading the cookie, root error pages and not-found (they sit outside the scope; get their own small scope).
- Pages stay mostly static; only the language-reading part is dynamic (same pattern as the app).
- Decisions needed: Nepali legal text (a draft by me is not legal advice and needs the user's lawyer), and whether tab titles follow the language.

## 3g-1 as built
- `(site)` layout is wrapped in `IntlScope`; header, footer, band, legal layout and the home/about/contact pages are server components using `getTranslations("Site")`. Home, about and contact titles follow the language (`generateMetadata`).
- Language switch added to the site header (desktop and phone menu). It re-renders the page like in the app.
- Legal pages (privacy, terms, data deletion) stay English; in Nepali mode a short Nepali note at the top says the full text is in English. `ReachUs` has an `english` option so the sentences inside them stay English.
- Lists of strings are written as `_p1`, `_p2`, ... keys; `t.raw` arrays did not survive the Nepali-over-English merge.
- The public site now renders per request (language cookie), same as the app; it was static before.

## 3g-3 as built
- Tab titles: `export const generateMetadata = () => pageTitle("key")` in 46 pages; words in `titles.json`.
- Not found page reads the language on the server, in its own Suspense so the rest stays static.
- Root crash page, global crash page and toast labels sit outside the language scope, so `hooks/use-error-words.ts` holds a tiny English/Nepali word list and reads only the language cookie.
- Suspended-account notice uses `Site` messages (it renders inside the app's scope).
- 3g-2 (legal pages) was decided as: stay English with a Nepali note, so nothing more is needed there.
- Not seen on screen: suspended notice and the two crash screens (they need a suspended account or a crash).
