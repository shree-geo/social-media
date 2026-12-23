# Follow-up automation (approval level)

Goal: stalled leads and unpaid orders get a drafted message, and staff approve it with one click. Nothing is sent without a person pressing Send.

## What exists today (verified in code)
- Leads have `next_followup_at`, a note and `followup_alerted_at`; a task in `services/leads.py` alerts staff when due.
- `services/messaging.py` knows the 24-hour reply window and can send an approved WhatsApp template when it is closed.
- Nothing finds stalled leads or overdue payments by itself, and nothing drafts a message.

## Decisions (confirmed)
- Rules, all three switchable per business: silent lead (2 days), overdue payment (3 days), late delivery (1 day).
- Language: match the customer's last message, editable before sending.
- Limits: 1 follow-up per customer per 24 hours, 3 per lead, stop when the customer replies, no sending 9pm to 8am Nepal time.
- Visibility: the lead's owner, plus Owner and Admin roles.
- Still open: template names to submit to Meta for the closed-window case; decide when the Meta setup starts.

## Build steps
1. Table `followup_rules` per business and table `followup_suggestions` (lead or order, rule, draft text, status: pending, sent, dismissed, expired).
2. Celery beat task, every 15 minutes: apply the rules, create pending suggestions, skip duplicates and anything over the limits.
3. Draft text from small bilingual templates filled with customer name, item and amount. No AI at this stage.
4. API: list pending, edit text, send, dismiss, snooze. Send goes through the existing messaging service so the window and template logic is reused.
5. Screen: a "Needs follow-up" list with the draft, an edit box, Send, Snooze and Dismiss. Count badge on the nav.
6. Settings screen to switch rules on or off and change the days.
7. Every send and dismiss goes to the audit log; sent follow-ups appear in the chat history.

## Tests
- Rule fires once, not twice, and respects each limit and quiet hours.
- Stops when the customer replies; expires when the lead closes or the order is paid.
- Closed window picks the template path; open window sends free text.
- Row-level security: one business never sees another's suggestions.

## Out of scope for now
- Fully automatic sending (add later as a per-rule switch, after real usage).
- AI-written drafts and broadcast campaigns.

## Depends on
- The live Meta test, so the template path is proven with a real number.

## Status: built (approval level), not committed
- Rules live as three columns on `tenant_settings` (days, empty = off), not a separate rules table; simpler and enough for now.
- Table `followup_suggestions`, service `services/followups.py`, API `/api/v1/followups`, beat task every 15 minutes, screen `/followups`, nav badge, settings panel.
- A dismissed suggestion holds the next one back for the rule's days, like a sent one.
- Closed 24-hour window: the card says so and links to the chat; it does not send a template by itself, because template names are not chosen yet (open question above).
- Tests: 7 new integration tests; full suite 355 passed.
- Not checked: the screen in a real browser (the browser tool could not reach localhost this time).
