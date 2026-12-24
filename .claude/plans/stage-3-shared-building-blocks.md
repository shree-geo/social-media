# Stage 3: shared building blocks (part A)

Approved by the user on 2026-12-24 ("ok start stage 3"). Part B, the shared Table, is a separate step and needs its own go-ahead. Roadmap: `ui-ux-roadmap.md`.

## 1. Error, loading and not-found pages
- Today there is no `error.tsx`, `loading.tsx`, `not-found.tsx` or `global-error.tsx`, so a crash shows Next's default page and a bad URL shows a bare 404.
- New `ErrorPanel` in `components/ui.tsx`: icon, plain-language title, short text, a "Try again" button and a "Go home" link. One look for every failure screen.
- `app/(tenant)/error.tsx`: sits inside the tenant layout, so the sidebar stays and only the page area shows the panel.
- `app/(platform)/admin/error.tsx`: the admin shell is added per page, so this one shows a standalone panel with links to Overview and Log in.
- `app/error.tsx`: for the marketing site and auth pages.
- `app/global-error.tsx`: last resort when the root layout itself fails. It must render its own `<html>`, so it imports `globals.css` and uses only token classes.
- `app/not-found.tsx`: "We can't find that page", links to Home and Log in.
- `app/(tenant)/loading.tsx` and `app/(platform)/admin/loading.tsx`: the existing `Spinner` in the page area while a route loads.
- The error text never shows stack traces; the `digest` is shown small so support can find the log line.

## 2. Toast
- New dependency `@radix-ui/react-toast` (inside the approved Radix choice; needs a lockfile update).
- `components/toast.tsx`: `ToastProvider` (Radix Provider and Viewport) and `useToast()` returning `toast({ tone, title, description })`. Tones: success, info, error. Success and info close after 5 s, errors after 8 s, all can be dismissed.
- Mounted once in `app/providers.tsx`, so it works in tenant, admin and auth screens.
- Placement: bottom centre above the phone nav on small screens, bottom left from `md` so it never covers the live lead notices at the bottom right.
- Colours reuse the Alert tones; z-index above Modal. Reduced-motion users get no slide animation.
- Adopt in the four places that show a banner which never goes away: tenant business details save, admin site-settings save, follow-ups "sent/dismissed" notice, admin tenant-detail action notice. Error banners stay inline next to their form.
- Note: Radix Dialog blocks pointer events outside an open modal, so call `toast()` after the modal has closed.

## 3. One money, date and number format
- `formatMoney` in `lib/sales.ts` stays the single money formatter (en-IN lakh grouping, "Rs." for NPR). `compactMoney` in `lib/reports.ts` stays as the labelled compact variant and shares `currencyPrefix`.
- Fix the odd one out: `money()` in admin `tenant-detail.tsx` (browser locale, "NPR 1,000") and the price line in `new-tenant-form.tsx` now call `formatMoney`.
- Add `formatCount` (en-IN integers) next to it; replaces bare `toLocaleString()` in plans list, new-tenant form and the inbox byte-limit message.
- Add `adDateTime` to `lib/dates.ts`; replace the locale-dependent `toLocaleDateString(undefined, ...)` calls in admin pages and the login card with `adDay` / `adDateTime`, so dates read the same on every device.
- Visible change to mention: admin amounts read "Rs. 1,000" instead of "NPR 1,000".

## Not in this part
- Shared Table (Stage 3B), raw button clean-up, type scale (Stage 4).
- No backend changes.

## Verification
- ESLint, `tsc`, `next build`, `npm run check:contrast`.
- Browser: visit a bad URL (not-found); force a throw on a scratch page for the error panels; save business details and see the toast; navigate between pages for loading; check phone width and dark mode; check the admin money line.
- Record results in `docs/ui-ux-tracker.md` and commit in small steps.

## Open points
- The scratch copy in the session scratchpad is used for lint and build because `frontend/node_modules` is root-owned.
- The Next.js 16.4.3 security warning still needs a decision from the user.

## Verification round 2 (requested by the user, 2026-12-24)
- Rule from the user: no commit until the work is verified and the user approves.
- Use the local QA accounts only, never the user's own "Youngminds" tenant. Browser is signed in as that tenant, so log out first.
- See `loading.tsx` on screen with a temporary slow page; see `global-error.tsx` by temporarily throwing in the root layout. Both temporary edits are reverted afterwards.
- Click the real toast call sites as the QA owner: business details save, follow-ups send/dismiss.
- Admin side with `qa.support@example.com` (no two-step login): tenants list, tenant detail, plans list, new-tenant form for the money and date format. Settings save and tenant actions need a super admin; `qa.platform@example.com` has two-step login on, so those two toast sites need the user's decision.
- Stage 2 leftovers: create a sample order for the QA tenant, then click through order reason, delivery and channel-disconnect dialogs if data allows.
- Light mode: switch the dark media rule off from the page and look at the new pages and dialogs.
- Report results; ask before committing.
