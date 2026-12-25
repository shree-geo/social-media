# UI/UX improvement tracker

Approval: A = approved, P = proposed, - = not yet raised. Implementation and verification: Todo, Doing, Done.

## Decisions so far

- Brand: Teal, Coral and Mist palette; Classic Peak bubble logo; both configurable (docs/BRANDING.md). Approved 2026-12-23.
- Component approach: Radix UI as the headless library for dialogs, tabs and similar. Approved.
- Scope also includes: Nepali-language UI, dark-mode toggle, browser pass with screenshots.

## Issues

| # | Priority | Issue | Where | Approval | Implementation | Verification |
|---|---|---|---|---|---|---|
| 1 | Critical | Four hand-rolled modals; no Escape, focus trap or focus return; inconsistent z-index and overlay | fulfilment.tsx, channels-view, order-detail, products-view | A (Radix) | Done (components/modal.tsx; all 15 uses converted) | Yes: Modal tested in Chrome (focus, Tab trap, Escape, outside click, scroll lock, focus return, phone width); real dialogs checked: add product, new lead, send product, add to lead. Not reachable with the data: disconnect channel, order reason, delivery dialogs. |
| 2 | High | No loading, error, not-found or global-error boundaries | all routes | P | Done (ErrorPanel; error, loading, not-found, global-error) | Partly: not-found, tenant and admin error panels checked in Chrome; loading.tsx and global-error.tsx build but were not seen |
| 3 | High | Low contrast: ink-subtle text and control borders | theme.css | A | Done (tokens, check:contrast) | Done (script; light and dark checked in browser on login and site pages) |
| 4 | High | No shared Table component (12 hand-rolled tables) | activity, not-sent, order-detail, business-report, admin lists | P | Done (components/table.tsx; 11 tables converted, order items keeps its own markup because of its totals footer) | Partly: activity, not-sent, dashboard and order pages match the measurements taken before; keyboard scroll area, phone width and light mode checked. The five admin tables were not opened (the QA admin login must set up two-step login first) and were checked on a test page only |
| 5 | High | No toast system; one aria-live region in the app | app-wide | P | Done (components/toast.tsx on Radix Toast; used for 4 save and action banners) | Yes on a test page: show, dismiss, auto-close, phone placement. The four real call sites were not clicked, to avoid writing to real data |
| 6 | Medium | Three money formatters; tenant-detail uses browser locale instead of en-IN | lib/sales.ts, lib/reports.ts, tenant-detail.tsx | - | Done (formatMoney is the one formatter; compactMoney stays as the compact form; formatCount and adDateTime added; locale-dependent dates replaced) | Build and types only; admin pages not opened (needs a platform login) |
| 7 | Medium | 59 raw `<button>` bypass Button; mixed control sizes | app-wide | - | Done (Button, IconButton, Chip, LoadMore; 40px compact; 9 link buttons, 6 load-more, 5 chips, 7 icon buttons converted) | Yes in Chrome (heights, chips, send button); phone width not checked |
| 8 | Medium | Nine arbitrary font sizes outside the type scale | site, dashboard | - | Done (type tokens 2xs and title; odd sizes snapped to the scale) | Yes in Chrome (32px titles, 27.6/39.8px figures, 16px nav) |
| 9 | Medium | No shadow, z-index or motion tokens; no shared Tabs | app-wide | - | Done (shadow, z-index and motion tokens; shared Tabs, Menu and Breadcrumbs in Stage 5) | Yes in Chrome: dialog z 50, menu z 30; tabs arrow keys; menu focus return |
| 10 | Medium | Four files over 640 lines | thread, business-report, tenant-detail, order-detail | - | Done (ui.tsx barrel removed, atoms and molecules; seven files split, none over 400 lines) | Yes in Chrome for tenant pages; admin tenant dialogs not opened |
| 11 | Low | No dark-mode toggle (follows OS only) | app-wide | A (in scope) | Done (see 16) | Done (see 16) |
| 12 | Medium | Nepali-language UI | app-wide | A (in scope) | Todo | Todo |
| 13 | Medium | Teal, Coral and Mist palette, configurable brand and logo | theme.css, logo.json, brand-mark | A | Done | Done (contrast, lint, typecheck, build) |
| 14 | High | Every admin page wrapped itself in its own shell, so the sidebar was rebuilt on each menu click (reported by the user) | admin pages, admin/loading.tsx | - | Done (one shell in admin/(console)/layout.tsx; loading and error pages moved inside it) | Yes as super admin in Chrome: the sidebar element stays the same across all 8 menu items, back/forward work, phone width, console crash keeps the sidebar, sign-in pages unchanged |
| 15 | Medium | Hand-built tabs without arrow keys, hand-built More menu that loses focus, ten copies of a back link | orders, leads, deliveries, inbox, admin emails, order detail, detail pages | A | Done (molecules/tabs, molecules/menu, molecules/breadcrumbs on Radix Tabs and Dropdown Menu) | Yes in Chrome: roving tab stop, arrow keys, menu Escape and focus return, breadcrumbs on all 11 pages, admin tabs, chips and six dialogs, tenant pages at 430px; admin pages at phone width not checked |
| 16 | Low | No dark-mode toggle (follows OS only) | theme.css, shells, site | A | Done (Stage 6a: Light, Dark, Same as device; saved in the browser; no flash on load) | Yes in Chrome on public site, admin and business app; phone width not checked |
| 17 | Medium | Every page invented its own wrapper, width and header; detail pages hand-built theirs (Stage 7a, option A) | 28 views | A (option A) | Done (PageFrame, PageHeader with breadcrumbs, status and primary button) | Yes in Chrome on tenant and admin pages; phone width not checked |
| 18 | Medium | Order detail showed eight equal cards with no hint what to do next; three detail pages used three column splits (Stage 7b) | order, lead, customer | A (option A) | Done for orders and the column layout; lead Next step waits for a decision | Yes in Chrome (QA owner); phone width not checked |
| 19 | Low | Search boxes and dropdowns above lists differed in height, spacing and focus ring on every page (Stage 7c) | orders, leads, customers, payments | A (option A) | Done (FilterBar, SearchBox, FilterSelect) | Yes in Chrome (QA owner); phone width not checked |
| 20 | Medium | Order progress labels cut off on a phone; intermittent hydration mismatch on pages that wait for the signed-in user (Stage 7d) | order detail, all tenant pages | A (option A) | Done | Yes at 432px in Chrome (QA owner); admin pages at phone width not checked |
| 21 | High | The app was English only (Stage 6b phase 1: language switch, shell and navigation, login screens, shared states, dashboard top half in Nepali) | shell, auth, dashboard | next-intl, cookie | Done for phase 1 (messages split per feature in `frontend/locales/`, `npm run check:locales`); rest of the pages are phase 2 | Yes in Chrome (both languages); Nepali wording awaiting the user's review |
| 22 | High | Dates and the dashboard report were English only (Stage 6b step 2a: Nepali month names, Today/Yesterday, report cards, chart labels, status and channel words from locale files) | dashboard, all pages with dates | next-intl, `useDates`, `useLabels`, `useReportFormat` | Done, awaiting commit |
| 23 | High | The inbox was English only (Stage 6b step 2b: list, filters, chat, composer, WhatsApp templates, customer panel; times and follow-ups in one `useTimeText` hook) | inbox, plus time text on orders, payments, customers, channels, leads | next-intl, `locales/*/inbox.json` | Done, awaiting commit |
| 24 | High | Leads were English only (Stage 6b step 2c: list, follow-ups, board, lead page, New lead sheet, lost dialog, customer and product pickers) | leads, lead page, lead sheet (also opened from inbox and customers), order form pickers | next-intl, `locales/*/leads.json`, `locales/*/pickers.json` | Done, awaiting commit |
| 25 | High | Orders were English only (Stage 6b step 2d: list, order page, payment and delivery summary, invoice box, history, progress, new-order form, next-step card) | orders, order page, new order | next-intl, `locales/*/orders.json`, delivery/payment words in `labels.json` | Done, awaiting commit |
| 26 | High | Customers were English only (Stage 6b step 2e: list, possible-duplicate cards, customer page with leads, orders, chats and notes) | customers, customer page | next-intl, `locales/*/customers.json`; old English label maps removed | Done, awaiting commit |
| 27 | High | Deliveries, payments and the shared delivery/payment dialogs were English only (Stage 6b step 3a) | deliveries, payments, order page dialogs | next-intl, `fulfilment.json`, `deliveries.json`, `payments.json`; delivery action words in `labels.json` | Done, awaiting commit |
| 28 | High | Products were English only (Stage 6b step 3b: list, add product, options, stock, photo, website link) | products | next-intl, `products.json`; units in `labels.json` | Done, awaiting commit |
| 29 | High | Channels list and the WhatsApp, Messenger and Instagram connect wizards were English only (Stage 6b step 3c) | channels, connect pages | next-intl, `channels.json`, `connect.json`, `useSetupError` hook | Done, awaiting commit |
| 30 | High | Staff, settings, business details, account, two-step panel and the login-link card were English only (Stage 6b step 3d) | staff, settings, account, shared login card and security panel | next-intl, `staff.json`, `settings.json`, `account.json`, `login-card.json`; role hints in `labels.json` | Done, awaiting commit |
| 31 | High | Activity log, follow-ups, not-sent list and the page-crash screen were English only (Stage 6b step 3e) | activity, follow-ups, not sent, tenant error page | next-intl, `audit.json`, `followups.json`, `not-sent.json`, `useAuditText`; error panel takes its words as props | Done, awaiting commit |

## Open items

- `frontend/node_modules` is root-owned and empty, so checks run in a scratch copy. Fix: `sudo chown -R kapil:kapil frontend/node_modules`.
- Responsive and screen-reader pass still to do, once the app runs against the backend.
