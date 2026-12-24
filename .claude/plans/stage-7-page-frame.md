# Stage 7: standard page frame (option A, chosen 2026-12-24)

Preview the user chose from: the "Screen layout options" design canvas, option A. No colour, logo or backend change.

## Problem
- 25 views each write their own `<main className="mx-auto w-full max-w-… px-4 py-6 sm:px-8 sm:py-8">` (six different widths).
- Detail pages (order, lead, customer, admin business) hand-build their own header: title, status pill, subline, buttons, in different orders.
- `PageHeader` is only used by list and settings pages; it has no place for a status, a breadcrumb or a quiet menu.
- The next thing to do is buried: order detail shows eight equal cards.
- List pages lay out their tabs, search and selects differently each time.
- Phone: header buttons wrap badly (lead name breaks beside two buttons).

## Parts (each one verified, then committed only after the user says yes)

### 7a Frame and header
- New `components/molecules/page-frame.tsx`: `PageFrame` with `width` ("narrow" 2xl, "form" 3xl, "default" 5xl, "wide" 6xl) and `as` ("main" for the business app, "div" for the admin console whose shell already pads). One place for padding and max width.
- `PageHeader` grows: `breadcrumbs` (uses the Breadcrumbs molecule), `status` (pill beside the title), `actions` for the main button, `menu` for the quiet More menu. On a phone the main button takes the full row and More sits beside it.
- Convert all 25 `<main className=…>` wrappers and the four hand-built detail headers (order, lead, customer, admin business) to it.
- Rule for widths: lists and reports "wide"; detail "wide"; forms "form"; account and settings "default"; wizards "narrow". Written in the molecule's comment.

### 7b Detail pages: next step and side column
- New `components/molecules/next-step.tsx`: label NEXT STEP, a short title, one sentence, one button. Pure helper in `lib/` decides the text per status (orders first: New → Confirm, Confirmed → Mark ready, Ready → Send for delivery, Out for delivery → Mark delivered; leads: next follow-up; closed or cancelled: no card).
- New `DetailLayout` (main column and a 20rem side column; stacks on a phone, side column after main) used by order, lead and customer pages. Money, delivery and invoice go in the side column.
- Order detail: header, stepper, next step, items and history left; payment, delivery, invoice right (as in the preview).

### 7c List pages
- New `components/molecules/filter-bar.tsx`: one row for tabs or chips, search box and selects; wraps on a phone. Applied to orders, leads, customers, deliveries, payments, not sent.
- The Add button stays in the header as the main action.

### 7d Phone polish and checks
- Header rules above, lead header fix, tap targets 40px or more.
- Check every converted page at phone width if the browser window allows it.

## Out of scope
- Option C (workspace) for Inbox, Leads, Orders: a later stage, only if the user asks.
- Nepali UI (Stage 6b): after this, unless the user reorders.

## Verification (each part)
ESLint, tsc, production build; in Chrome as the QA owner (read-only on the user's own data): every converted page loads, no console errors, header and widths consistent, keyboard order sensible, light and dark. Update `docs/ui-ux-tracker.md` and add an "as built" section here.

## Needs the user
- Commit Stage 6a (dark-mode toggle) first so this work is not mixed into that commit.
- Agree the widths rule and the next-step wording (Nepali comes with Stage 6b).

## 7a as built (2026-12-24)
- `components/molecules/page-frame.tsx`: `PageFrame` with widths narrow (2xl), form (3xl), default (5xl), wide (6xl), full (96rem) and `as` main or div. 34 page wrappers in 28 files now use it (tenant and admin). Left alone on purpose: the dashboard, the phone-only More page, error, loading and not-found pages, and the public site.
- Width changes you may notice: staff, new package and add a business (4xl) are now 5xl; the lead detail stays 5xl; account, channels, new order, admin settings stay 3xl.
- `PageHeader` now takes `breadcrumbs`, `status`, `leading` (avatar), `primary`, `actions` and `menu`. With a `primary` button, a phone shows it full width on the first row. List pages keep passing `actions`.
- Detail headers rebuilt on it: order, lead, customer, admin business. Forms (new order, new package, add a business) pass `breadcrumbs` to it instead of a separate component.
- Checked in Chrome (QA owner and super admin): order, lead, customer detail, orders, leads (list and board width 1296), staff, account, settings, new order, admin business detail, add a business, new package, admin settings. No app console errors. ESLint, tsc, production build pass.
- Not checked: phone width (the browser window will not resize), the other admin list pages and the two channel wizards on screen (compiled and linted only).
- Still to do in later parts: the Next step card and side column (7b), the filter bar (7c).

## 7b as built (2026-12-24)
- `components/molecules/detail-layout.tsx` (DetailLayout, DetailMain, DetailSide: main column plus a 22rem side column, stacked on a phone) now used by order, lead and customer pages. Order, lead and customer used three different column splits before.
- `components/molecules/next-step.tsx` and `lib/next-step.ts` (sentence per step). The order page shows the card between the progress bar and the body while there is a next step; the one main button now lives in the card instead of also sitting in the header (one button, not two copies). The header keeps Open chat and More. Cards are hidden for cancelled, rejected and returned orders and when nothing can be done.
- Not done on purpose: a Next step card for leads. A lead's main button (Convert to order) stays in its header; the plan's "next follow-up" card would repeat the Next follow-up panel in the side column. Waiting for the user's call.
- Checked in Chrome (QA owner): order (Start preparing card, side column of payment, delivery, invoice), lead and customer (two columns, 352px side). No console errors. ESLint, tsc, production build pass. Not checked: phone width; the card's button actions (not clicked, they change data).

## 7c as built (2026-12-24)
- `components/molecules/filter-bar.tsx`: `FilterBar` (one wrapping row, same spacing), `SearchBox` (icon, grows to fill) and `FilterSelect` (compact dropdown); search and dropdowns share one height (40px) and focus ring.
- Used by orders (tabs, status, search), leads list (search, stage, channel), customers (search) and payments (method, show voided). The leads "Mine / Everyone / No owner" chips stay beside the view tabs.
- Left out: deliveries and not sent have only tabs, no search or dropdowns, so there is nothing to put in a bar.
- Checked in Chrome (QA owner): orders, customers, payments, leads list; controls all 40px; no console errors. ESLint, tsc, production build pass. Not checked: phone width; typing in the filters on real data (the QA tenant has one order and one lead).

## 7d as built (2026-12-24)
- Checked at 432px wide in Chrome (QA owner): lead, order and customer detail; orders, leads, customers, payments, deliveries, staff, new order, settings. No sideways scroll anywhere; the main button is full width on the first row of the lead, customer headers; the Next step button is full width. The lead header needed no change.
- Fixed: the order progress bar cut "Out for delivery" off on a phone; labels now wrap below `sm`.
- Fixed (found while checking): a hydration mismatch on Orders, because pages render before `/auth/me` loads and, when it arrived before hydration finished, the browser drew buttons the server HTML lacked. `useMe` now holds its data back until hydration is done (`hooks/use-hydrated.ts`). Eight reloads clean. The cause predates Stage 7.
- Not checked: admin pages at phone width (the super admin session had expired and the login needs the user's password); channel wizards.
