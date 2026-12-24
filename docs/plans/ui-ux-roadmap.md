# UI/UX and branding roadmap

Status: Stages 1 and 2 done; Stages 3 to 7 awaiting approval, one at a time.
Issue-level status lives in [ui-ux-tracker.md](../ui-ux-tracker.md). How to change brand colours and the logo: [BRANDING.md](../BRANDING.md).

Decisions made so far: Teal, Coral and Mist palette; Classic Peak bubble logo, both configurable; Radix UI as the headless component library; sharp as a dev dependency for icon generation; extra scope of Nepali UI, dark-mode toggle, browser pass and tracker file.

Done and committed on `feature/branding-teal-coral`: Stage 1 (Teal, Coral and Mist brand, configurable logo and colours, contrast check) and Stage 2 (one Radix Modal, browser-tested).

Each stage below needs your approval before I start. I implement, verify (ESLint, tsc, build, browser) and commit, one stage at a time.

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
