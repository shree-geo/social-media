# UI/UX and branding roadmap

Done and committed on `feature/branding-teal-coral`: Stage 1 (Teal, Coral and Mist brand, configurable logo and colours, contrast check) and Stage 2 (one Radix Modal, browser-tested in Chrome against the local stack).

Decisions so far: Teal, Coral and Mist palette; Classic Peak logo; Radix UI; sharp as a dev dependency; extra scope of Nepali UI, dark-mode toggle, browser pass and tracker.

**Update 2026-12-28:** the Teal, Coral and Mist palette and the Classic Peak logo described below were replaced by Brick, Sky, Marigold and Cream and the Kendra logo (how-to: `docs/BRANDING.md`; the finished rebrand plan was removed, it is in git history). The Stage 1 notes are kept as history; `scripts/build-brand-icons.mjs` mentioned below no longer exists (the brand is final and the kit files are used directly). The admin console no longer has its own navy menu.

**Update 2026-12-29:** the public and log in pages have a new design. Plan and decisions: `.claude/plans/website-ui.md`; how to change things: `docs/PUBLIC_PAGES.md`.

Issue-level status lives in `docs/ui-ux-tracker.md`; brand how-to in `docs/BRANDING.md`.

Each stage below needs your approval before I start. I implement, verify (ESLint, tsc, build, browser) and commit, one stage at a time.

## Stage 1 as built (brand and tokens)
- `theme.css` is the single token source (`--sc-*`); brand seeds: teal `#0b6e6e`, coral `#f2704c`, mist `#e3f1f0`; light and dark sets derived from them.
- Classic Peak bubble logo; shapes are data in `src/config/logo.json`, drawn by `BrandMark`. Other variants are kept there for later.
- `scripts/check-contrast.mjs` (`npm run check:contrast`) checks about 38 pairs in light and dark: text 4.5:1, borders and focus 3:1.
- `scripts/build-brand-icons.mjs` (`npm run brand:icons`, needs the `sharp` dev dependency) writes the SVG, 1024 PNG, app icon and favicon.
- Admin console keeps its own navy nav tokens; added `--sc-on-danger` and logo tokens.
- Two small contrast nudges from the approved table: subtle text `#547171`, strong line `#7e9090`.
- How to change colours or the logo: `docs/BRANDING.md`. Commit `c568c4a`.

## Stage 2 as built (current changes)
- New `components/modal.tsx` on Radix Dialog: Escape closes, Tab is trapped, scroll is locked, focus returns to the opener.
- Outside click does not close a dialog, so half-filled forms are not lost.
- Bottom sheet on phones, centered panel from `sm`; sizes sm, md and lg.
- New `--sc-scrim` token in `theme.css` (the old overlay turned light in dark mode).
- Order reason, channel disconnect and add-product dialogs converted; all other Modal imports repointed.
- Verified in Chrome: add product, new lead, send product, add to lead, and phone width. Disconnect, order reason and delivery dialogs still need sample data.
- Commits: `4a0685d` (Stage 2), `6d7d8a1` (tracker note).

## Stage 3: shared building blocks
- Shared Toast (Radix) for save, error and undo feedback, replacing ad-hoc inline messages.
- Shared Table component to replace the nine hand-rolled tables, with sticky header and an empty state.
- One money and date formatter in en-IN, replacing the three current money formatters.
- Add `loading.tsx`, `error.tsx`, `not-found.tsx` and `global-error.tsx` so failures never show a blank page.

## Stage 4: consistency clean-up
- Replace the 59 raw `<button>` elements with the shared `Button`.
- Collapse the nine arbitrary font sizes into the type scale.
- Add shadow, z-index and motion tokens to `theme.css`.
- Split the four files over 640 lines where it helps readability.

## Stage 5: navigation and layout
- Review sidebar grouping, active states and breadcrumbs.
- Radix Tabs for the places that use hand-rolled tabs.
- Tidy page headers and spacing across tenant and admin shells.

## Stage 6: dark-mode toggle and Nepali UI
- Manual light, dark and system toggle that remembers the choice.
- Nepali-language UI: string extraction, language switch, Devanagari font check.
- Needs your decision on who supplies and reviews the translations.

## Stage 7: full QA pass
- Browser walkthrough of every main screen, light and dark, desktop and phone, with screenshots.
- Accessibility check against WCAG 2.2 AA (keyboard, focus, contrast, labels).
- Click through the dialogs not yet seen: disconnect channel, order reason, delivery (needs a sample order).

## Open items
- Next.js 16.4.3 shows a security-vulnerability warning on build; an upgrade needs your approval.
- `frontend/node_modules` is root-owned on your machine; fix with `sudo chown -R kapil:kapil frontend/node_modules`.
- The Meta app icon must be re-uploaded by hand from `public/brand/app-icon-1024.png`.
- No backend changes are planned; any that come up will need your written approval first.
