# Stage 6b phase 2: sales pages in Nepali (plan, 2026-12-24)

Phase 1 is committed (7406976). Same approach: next-intl, `locale` cookie, `frontend/locales/<language>/<feature>.json`, `npm run check:locales`.

## Decisions made (2026-12-24)
1. Status and stage names: keys stay in code (CONFIRMED, CONTACTED), the words move to the locale files. The lists in `lib/sales.ts`, `lib/leads.ts`, `lib/inbox.ts`, `lib/reports.ts` keep only keys, colours and icons; screens look the words up with `t()`.
2. Dates: Nepali month names (पौष) in Nepali mode; digits stay 0-9, so amounts, phone numbers and order numbers match invoices and other systems. English mode unchanged. Done in `lib/dates.ts` once, so every page gets it.
3. Server messages (API errors such as "Request validation failed"): stay English for now. No backend change. Revisit after the screens are done.
4. Small steps, one commit each, after the user's yes.

## Steps (each: build it, check both languages in Chrome, report, ask before commit)
- 2a Dates and the report cards on the dashboard (`_report/*`, `business-report.tsx`; about 740 lines), plus the Nepali month names in `lib/dates.ts`. New files: `locales/*/reports.json`.
- 2b Inbox (13 files): list, chat, reply box, Not sent. New: `inbox.json`.
- 2c Leads (9 files): list, board, follow-ups, detail, new lead, lost reason. New: `leads.json`.
- 2d Orders (12 files): list, detail, Next step card (text in `lib/next-step.ts` moves to the locale file), new order, payment and delivery forms. New: `orders.json`.
- 2e Customers (4 files). New: `customers.json`.
- Each step adds its name to `src/i18n/namespaces.ts`.

## Working rules
- Words that business owners use daily go in the user's confirmation list (lead, follow-up, order, invoice, delivery, payment, product); I draft, the user reviews.
- Plurals use the library's plural syntax; amounts keep `Rs.` and 0-9 digits.
- Strings built in code today ("5 days left", "Ordered Today") become messages with placeholders, not joined fragments.
- Pieces used by pages outside the language scope (public site, toasts, root errors) stay English and are left alone.

## Checks per step
ESLint, tsc, `check:locales`, production build; Chrome in English and Nepali on each touched page (loads, no console errors, no hydration error, English unchanged, no text clipped at phone width); tracker row updated.

## Not in this phase
Deliveries, payments, products, channels, staff, settings, activity, account (phase 3); admin console; public site; toasts; root error and not-found pages; server messages.

## 2a as built
- `lib/dates.ts` functions take an optional `labels` (English by default); `hooks/use-dates.ts` binds them to the chosen language. 11 tenant files use `useDates()`. Admin pages keep the English defaults.
- Month names, "Today", "Yesterday" are in `locales/*/common.json` (`Dates`). Digits stay 0-9.
- `locales/*/labels.json` holds the words for status, stage, channel, lead source and lost reason; `hooks/use-labels.ts` reads them. The lists in `lib/sales.ts` and `lib/leads.ts` stay for pages not yet translated.
- `locales/*/reports.json` holds the report cards; `hooks/use-report-format.ts` gives money (lakh/crore), counts, reply times and chart labels.
- Money keeps the `Rs.` prefix in both languages (matches invoices and `formatMoney`): on the user's wording list.

## 2b as built
- `locales/*/inbox.json` (`Inbox`), `Time` section in `common.json`, `Classification` words in `labels.json`.
- `hooks/use-time-text.ts` replaces `formatTime`, `dayLabel`, `windowRemaining`, `lastWrote` and `followupText` (removed from `lib/`). Six other pages now use it for their times (orders, payments, customers, customer 360, channels, leads).
- The quick replies sent to customers (address, phone, order confirmed) follow the chosen language; the agent can edit before sending.
- Still English on purpose: the stage drop-down (`StageSelect`, `LeadSheet` in 2c), the product picker (2d), server error text, page titles in the browser tab.

## 2c as built
- `locales/*/leads.json` (`Leads`) and `locales/*/pickers.json` (`Pickers`, shared by the lead sheet, order form and inbox composer, so the order form's pickers are already in Nepali). `Common` gained cancel, save, add, edit, clear.
- `leadErrorText` became the `useLeadError()` hook; `describe()` became `useDescribe()`; follow-up presets return keys (`evening`, `tomorrow`, `in3days`, `nextWeek`).
- `STAGE_HINT` and `LOST_REASON_LABEL` removed from `lib/leads.ts`. `STAGE_LABEL` stays until `customer-360.tsx` moves in 2e.
- Notes people type, staff names and server error text stay as written.

## 2d as built
- `locales/*/orders.json` (`Orders`); `labels.json` gained payment status, status action (button wording), delivery status, delivery method, payment method. `useLabels` has `paymentStatus`, `statusAction`, `deliveryStatus`, `deliveryMethod`, `paymentMethod`.
- `lib/next-step.ts` removed (its text is `Orders.nextStep_*`); `STATUS_ACTION` removed from `lib/sales.ts`. `NextStep` card label is `States.nextStep`.
- Still English until phase 3: the delivery, payment and void dialogs inside `components/fulfilment.tsx`, the `pcs` unit and other data typed by the business.

## 2e as built
- `locales/*/customers.json` (`Customers`), added to `NAMESPACES`. Duplicate reasons are `reason_<code>` messages with the code shown as-is when unknown.
- Customer page uses `useLabels()` for stage, order status and payment status. `STAGE_LABEL`, `STATUS_LABEL` and `PAYMENT_LABEL` removed from `lib/`.
- Checked in Chrome in both languages; no console errors. Phase 2 is complete once this is committed.
