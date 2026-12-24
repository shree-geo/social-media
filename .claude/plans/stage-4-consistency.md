# Stage 4: consistency clean-up

Started by the user on 2026-12-24 ("ok start stage 4"). Part of `ui-ux-roadmap.md`. Rule: no commit until the work is verified and the user approves. Three decisions below need the user's answer before code changes.

## What the audit found (frontend/src)
- 56 raw `<button>` elements outside `ui.tsx`. They are not all "Button" material:
  - 9 tab or segmented controls (`role="tab"`): emails, businesses, dashboard period, deliveries, inbox view, leads, orders.
  - about 12 toggle chips or radios (`aria-pressed`, `role="radio"`): payment method, classify, filters.
  - about 8 whole-row or card buttons: conversation rows, pickers, more menu.
  - about 6 icon-only buttons: close, log out, collapse, show password.
  - about 8 text-style links (quiet buttons).
  - the rest are real actions that should use `Button`.
- 9 arbitrary font sizes: page title `sm:text-[2rem]` (4 places), big numbers (1.6, 1.7, 1.75, 1.9 and 2.6rem), chart labels `11px`, `0.7rem`, nav `0.95rem`.
- Shadows (`shadow-sm/lg/xl` plus two inset shadows), z-index (10, 20, 30, 40, 50, 60) and transitions are all written inline with no tokens.
- Files over 640 lines: `inbox/[id]/thread.tsx` (798), `dashboard/business-report.tsx` (729), admin `tenant-detail.tsx` (695), `orders/[id]/order-detail.tsx` (644).

## Step 4a: tokens (no look change)
- Type: add `--sc-text-2xs` (11px, chart labels and tiny captions) and `--sc-text-4xl` (32px, desktop page title). Map the arbitrary sizes onto the scale: big numbers to `text-2xl` (28px) and `text-3xl` (40px), nav item to `text-base`. Largest visual change is about 2px on some figures.
- Shadow: `--sc-shadow-sm`, `--sc-shadow-lg`, `--sc-shadow-xl` with the exact values used today; components use `shadow-sm/lg/xl` as now, so nothing moves.
- Z-index scale as tokens: sticky 20, menu 30, notice 40, modal 50, toast 60. Utilities `z-sticky`, `z-menu`, `z-notice`, `z-modal`, `z-toast` replace the loose numbers.
- Motion: `--sc-duration` and `--sc-ease` feed Tailwind's default transition settings, so every `transition-*` follows one place. Reduced-motion handling already exists.

## Step 4b: buttons (decision 1)
- Convert true actions to the shared `Button`.
- Add `IconButton` (icon only, requires an accessible label) and `Chip` (toggle with `aria-pressed`) to `ui.tsx` for the repeated patterns.
- Tabs/segmented controls and whole-row buttons stay for Stage 5, which replaces tabs with Radix Tabs (keyboard arrows, correct roles).

## Step 4c: long files (decision 3)
- Pure moves only: lift self-contained components into sibling files. No logic or markup changes.

## Verification
- ESLint, `tsc`, `next build`, `npm run check:contrast`.
- Browser (local QA tenant owner and the super admin): every touched page in dark and light, phone width, keyboard focus on converted buttons, before and after measurements of font sizes.
- Report, then ask before committing. No backend changes, no new dependency.

## Decisions (user, 2026-12-24)
- Buttons: Button + IconButton + Chip. The user finds current buttons large and bulky: make them compact, minimal and modern. Components must be reusable and scalable.
- Type scale: snap odd sizes to the scale.
- Long files: split them. Follow atomic design for UI (atoms, molecules, organisms), keep DRY, and move logic into helpers in `lib/` and hooks, so a feature can grow or shrink without touching one giant file.

## Extra finding
About 15 `<Link>` elements are hand-styled as buttons (`inline-flex min-h-11 ... bg-primary`) instead of using `buttonClass()`. They move to `buttonClass()` in 4b too.

## Compact sizing (4b)
- Button md: 40px high (was 44), 14px text, px-3.5. sm: 32px high (was 36), 13px text, px-2.5. Icons 16px.
- Inputs and selects: 40px high, text stays 16px (avoids iOS zoom), so buttons and inputs line up in forms.
- Icon buttons 36px on desktop; chips 32px.
- All stay above the WCAG 2.2 AA minimum target size (24px). Primary phone actions keep a 44px touch height through a `touch` size on the bottom bar and composer.

## Sub-steps, each verified and approved before its commit
- 4a: tokens (type, shadow, z-index, motion) and snap odd sizes. No other visual change.
- 4b: compact Button/inputs, new IconButton and Chip, convert raw buttons and link-buttons.
- 4c: atomic structure and file splits, one large file at a time (thread, business-report, tenant-detail, order-detail, then lead-detail and products-view if still over 450 lines). Pure moves; logic goes to `lib/` and hooks.
  Target layout: `components/atoms` (Button, Field, Pill...), `components/molecules` (StatCard, ChipGroup...), page-specific organisms next to their page in a `_components` folder, shared logic in `lib/`. `ui.tsx` is split by this and keeps re-exporting, so imports do not break.

## 4a as built (2026-12-24)
- theme.css: new tokens `--sc-text-2xs` (11px), `--sc-text-title` (32px), shadows, z-index scale, `--sc-duration`, `--sc-ease`; Tailwind default transition now follows them. globals.css: `z-sticky/menu/notice/modal/toast` utilities.
- Replaced 9 arbitrary font sizes and 6 loose z-index values (12 files). Only local `z-10` (chart tooltip inside its own box) stays.
- Verified in Chrome: page titles 32px, big figures 27.6px or 39.8px, nav 16px, dialog and overlay z-index 50, order More menu 30, shadow-xl comes from the token, transitions 150ms. ESLint, tsc, build, contrast pass.
- Note: Tailwind dev output was stale after the change; restarting the frontend container (and clearing `.next/dev`) fixed it. Not a code problem.

## 4b as built (2026-12-24)
- New `lib/cx.ts` (class joiner; `ui.tsx` re-exports it), `components/atoms/button.tsx` (Button, buttonClass, new IconButton and Chip; sizes sm 32px, md 40px, touch 44px), `components/molecules/load-more.tsx`. `ui.tsx` re-exports Button, buttonClass, Chip, IconButton so no import changed.
- Fixed: `Button` could not be disabled while `loading` if the caller passed `disabled`; now both disable it.
- Inputs and selects are 40px high (text stays 16px); textarea unchanged in height.
- Converted: 9 hand-styled link buttons to `buttonClass`, 6 "Show more" rows to `LoadMore`, 5 filter pills to `Chip`, 7 icon buttons to `IconButton`, 6 text actions to `Button`, the chat send button to `IconButton` (round, 44px).
- Left raw on purpose: tabs and segmented controls and radios (Stage 5, Radix Tabs), whole-row buttons (pickers, products row), the two nav-coloured logout buttons and the notice dismiss (dark nav palette), qty steppers, pager numbers, inline text links in a sentence, the order "More" menu items, the marketing site buttons in `site.tsx`.
- Not done: hand-rolled search inputs on a few list pages still use their own padding.

## 4c as built (2026-12-24)
Pure moves with no logic or markup changes (done by a small script that cuts named top-level blocks into new files and generates their imports, then checked by ESLint, tsc and the browser).
- `ui.tsx` (370 lines) is now a barrel of 18 lines. Atoms: `button`, `avatar`, `pill`, `spinner`. Molecules: `form-fields`, `alert`, `error-panel`, `empty-state`, `panel`, `load-more`. Every existing `@/components/ui` import still works.
- New `hooks/` (use-lead-patch) and `lib/` helpers: `cx`, `inbox-thread`, `report-format`, `admin-subscription`, `products`, `page-channel`.
- Page-specific pieces live next to their page in `_components` (or `_report` for the dashboard): inbox thread, order detail, lead detail, products, messenger and Instagram wizard, admin tenant detail, dashboard report.
- Largest files before to after: thread 798 to 189, business-report 729 to 124, tenant-detail 695 to 265, order-detail 644 to 395, lead-detail 533 to 129, products-view 492 to 68, messenger-wizard 466 to 134. No file is over 400 lines now.
- Convention for new work: smallest reusable piece in `components/atoms`, combinations in `components/molecules`, page-only pieces in the page's `_components`, pure logic in `lib/`, React state logic in `hooks/`.
- Checked in Chrome as the QA owner: inbox thread (bubbles, composer, Send product dialog, customer panel, sort buttons), dashboard (all sections, charts, tables), order detail (items, totals, history), products (expand row, extras), Instagram wizard intro, new lead and lead detail (stages, panels, stage change). No console errors from the app.
- Not checked: admin tenant detail dialogs (the super admin session is gone from this browser; they compile and lint but I have not opened them), the messenger wizard past the intro, and `order-detail`'s payment, delivery and invoice side boxes were left inline on purpose (they share state with the page).
