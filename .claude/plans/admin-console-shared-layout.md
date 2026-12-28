# Admin console: keep the shell on screen when switching pages

Reported by the user on 2026-12-24, logged in as super admin: switching between admin menu items re-renders the whole page. Rule: no commit until verified and approved.

## What is wrong
- Every admin page wraps itself in its own `AdminShell` (10 pages). Going from one admin page to another destroys the sidebar and builds it again, so the whole screen flashes instead of only the content area. Measured in Chrome: the `<aside>` element is replaced on every menu click.
- The tenant app does not have this problem: its shell lives in `(tenant)/layout.tsx`.
- My Stage 3A `app/(platform)/admin/loading.tsx` makes it worse: it is outside the shell, so a route change can swap the whole screen for a bare spinner with no sidebar.

## Fix
- Add a route group `app/(platform)/admin/(console)/` with a `layout.tsx` that renders `AdminShell` once. URLs do not change (route groups are not part of the URL).
- Move the shell pages into it with `git mv`: overview, tenants (list, new, [id]), plans (list, new), deliveries, emails, settings, account.
- Leave the sign-in style pages where they are (login, forgot-password, reset-password, set-password, change-password): they have no sidebar.
- Remove the `<AdminShell>` wrapper from the 10 pages.
- Move `loading.tsx` into `(console)` and render only a spinner, so the sidebar stays and only the content area shows "Loading…".
- Add `(console)/error.tsx` that shows the error panel inside the shell; keep the existing `admin/error.tsx` for the sign-in pages.
- No behaviour change: same redirects (login, change password, two-step login), same data.

## Not touching
- Backend, the Next.js version, any component styling.

## Verification
- ESLint, `tsc`, production build.
- In Chrome as the super admin: sidebar element stays the same across every menu click (record it), no full-screen flash, each page still loads, active menu item updates, browser back and forward work.
- Also check the sign-in pages still render without a sidebar, phone width, and that an error inside the console keeps the sidebar.
- With a super admin session I can also finally open the admin pages that use the new Table and click the admin toasts.
- Report results and ask before committing.
