# Plan: finish the incomplete existing features

**Branch:** `feature/complete-existing-features` (from `develop`)
**Scope:** only half-built features and known defects. New features (couriers, AI, broadcasts) are out.
**Source:** sections 2.2 and 3 of `docs/PRODUCT_OVERVIEW_AND_MARKET.md`. Every item is checked in the code before work starts.

**Status key:** `[x]` done and tested, `[ ]` not done. Updated 2026-12-22.

| Phase | Topic | Status |
| --- | --- | --- |
| 0 | Re-check and baseline | Done, committed |
| 1 | Correctness defects | Done, committed |
| 2 | Staff and access | Done, committed |
| 3 | Onboarding and channels | Done, committed |
| 4 | Visibility for the team | In progress (audit log done) |
| 5 | Tests and docs | Not started |

## Phase 0: re-check and baseline (done)
- [x] Re-check each item in the code (the document was written from reading, not running)
- [x] Run existing tests for a baseline: 149 unit + 98 integration passed
- [x] Write a failing test first for each suspected defect

## Phase 1: correctness defects (done: `59aa46c`, `d57372f`, `37d9d18`)
- [x] Order with an invoice can no longer change items or shipping (409 `order_invoiced`); before, items crashed and shipping drifted
- [x] Nepali fiscal-year numbering uses real 1 Shrawan dates (BS 2070–2090) instead of a fixed 16 July
- Dropped after checking: stock check at order creation (confirm already refuses short stock), the `e()` helper (only used on text)

## Phase 2: staff and access (done: `49dfeff`, `e71ff9c`)
- [x] Ended sessions stop working at once (session checked on every request, not after 15 minutes)
- [x] Staff screen in the owner portal: add, edit, change role, disable/enable, reset login
- [x] Server rules: no self-change, only an Owner touches an Owner, enabling needs a free plan seat, last Owner protected, shared logins can't be reset
- [x] Suspended or cancelled owner sees a "your account is paused, contact us" page
- [x] Order form hidden from people without `order.write`; clearer "access turned off" login message

## Phase 3: onboarding and channels (done: `c516bf2`)
- [x] "Check now" on each channel card (re-checks with Meta; once per 20 s per channel)
- [x] Setup step "test message" has a "Check my connection" button (a real send needs a customer in the 24 h window)
- [x] Admin console: "Reset login" for a business owner, with the copy-paste message
- [x] "Add your staff" setup step links to Staff and ticks itself
- [x] Dev fix: backend reloads only on `app/` changes and no longer hangs on open browser tabs
- [ ] Human-agent tag: waits for Meta approval, no code change planned
- Reconnect link already existed

## Phase 4: visibility for the team (done)
- [x] Activity (audit log) screen: table with filters and paging; Owner and Admin only
- [x] "Not sent" screen: failed outgoing replies (incl. "delivery unknown") with a Send again button; asks first when it may have reached the customer
- [x] Dead incoming webhook events: admin-console "Failed incoming messages" screen with Send again (not tenant data, so not for business owners; Admin and Super admin only)
- [x] Platform overview: monthly recurring revenue (paying businesses only, price minus discount per month), at-risk amount, running-out-soon and overdue lists with owner contact; Support staff don't see it

## Extra: business details screen (done)
- [x] Settings > Business details (Owner and Admin): name, legal name, PAN/VAT, VAT-registered, address, phone, email, invoice footer; audited; applies to new invoices only
- [x] Dashboard setup step "Check your business details" turns green when PAN/VAT and address are filled, and the checklist's next-step button is no longer stuck behind it

## Phase 5: tests and docs (done)
- [x] Tests for the gaps: webhook retry and give-up, the daily subscription job, merge rules and permissions, invoice page (Nepali text, escaping). Dashboard, invoice PDF, merge undo and the stuck-send sweeper were already covered
- [x] `tests/security/`: every API route needs a login, staff and admin logins stay separate, viewer is read-only, Support can't see money, CSRF enforced
- [x] `docs/ARCHITECTURE.md` now says Instagram is built (only TikTok is later)

## Known gaps and open items
- Support phone and email are not set in the admin console, so the contact page says "details will be published soon"
- mypy reports 8 errors in test files not touched by this work (same on committed code)
- Not browser-tested: admin console "Reset login" (no admin password); live Meta success path (Meta not configured locally)
- Test data left in the dev database: Youngminds business with logins Test Sales, QA Sales, QA Admin

## Decisions needed
- Email sending and password reset are "not built", not "incomplete": include here, or make them the first new feature?
- Who owns the Meta approvals that gate live WhatsApp and Instagram checks?
- Is a staging environment available for live-channel checks?

## How to test
- Backend: run inside the backend container (host `backend/.venv` is root-owned and empty). Integration tests need `infra/` copied to `/infra` in the container
- Frontend: `npx tsc --noEmit` and `npm run lint` in the frontend container
- App runs on http://localhost:8095 (`make up`)
