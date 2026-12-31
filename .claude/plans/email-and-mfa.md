# Email service and two-step login (MFA) — DONE

Branch: `feature/email-and-mfa` (stacked on PR #1). Status: built and tested, not yet committed.
Result: 327 backend tests pass, frontend type-check and lint clean, checked in the browser with Mailpit.

## 1. Foundation — DONE
- [x] Migration 0015: email outbox, invite token type, recovery codes, renewal-reminder log, replay-protection column
- [x] Encrypted single-column helper for secrets (`seal` / `unseal`)
- [x] Settings: `PLATFORM_MFA_REQUIRED` (production refuses to start with it off), sender name
- [x] QR library `segno` added (rebuild the backend image so it persists)

## 2. Email service — DONE
- [x] SMTP sender (STARTTLS or port 465), swappable for tests
- [x] Bilingual (English + Nepali) HTML and text emails with an action button
- [x] Outbox: queued in the same transaction, encrypted body, wiped once sent
- [x] Retries with back-off (1m, 5m, 15m, 1h, 6h), then "gave up"; sweeper re-queues missed ones
- [x] Admin → Emails page: filter by status, "Send again", warning when SMTP is not set

## 3. Set-password links replace temporary passwords — DONE
- [x] New owner, new staff and "Reset login" get a one-time 7-day link
- [x] Link is emailed (optional) and shown once as a copyable WhatsApp message
- [x] Opening an emailed link marks the email confirmed; a copied link does not
- [x] Pages: /set-password and /admin/set-password; old temporary-password accounts still work

## 4. Password reset and email confirmation — DONE
- [x] Forgot password for businesses and the admin team, same answer for everyone
- [x] Reset link works once for 1 hour, max 3 a hour, newest link cancels older ones
- [x] Reset ends all sessions, clears lockout, sends a "password changed" notice
- [x] Confirm-email link (3 days) and "resend" on My account

## 5. Two-step login — DONE
- [x] Authenticator-app codes (standard TOTP), each code usable once
- [x] QR code and typed key for setup; 10 one-time recovery codes
- [x] Login asks for the code after the password; wrong codes count towards lockout
- [x] Required for the admin team (blocked from the console until set up, cannot turn off)
- [x] Optional for businesses; turn off or renew recovery codes needs password plus code
- [x] Owner/Admin can reset a teammate's two-step; CLI `reset-platform-mfa` for our team
- [x] Security emails: turned on, turned off, recovery code used, reset

## 6. Renewal reminders — DONE
- [x] Daily job emails each Owner at 15, 7, 3, 1 days before the end, and on grace and expired
- [x] Never sent twice; a late-added package gets only the reminder due now

## 7. Screens — DONE
- [x] Login code step, forgot / reset / set-password / verify-email pages
- [x] My account (business and admin) with password, email status and two-step panel
- [x] Add staff "email the link" option, reset two-step button, new setup-link card
- [x] Admin sidebar: Emails and My account; activity labels for the new actions
- [x] QR code clipping fixed (added a viewBox on the server)

## 8. Tests and docs — DONE
- [x] New tests: outbox, reset and verification, two-step login, reminders, admin emails
- [x] Existing tests moved from temporary passwords to set-password links
- [x] Security scan updated for the new public link routes
- [x] Architecture and product docs updated

## 9. One shared email layout — DONE
- [x] `app/services/mail/layout.py`: the only place that decides how emails look (centred card, logo, English then Nepali, one button, notice box, detail rows, footer)
- [x] `templates.py` now only says what each email says; all nine kinds use the layout
- [x] Logo attached inside each message (small PNG, shows without a web address)
- [x] Footer reads support phone and email from Admin → Settings; skipped when empty
- [x] Tests: every kind uses the layout, logo attached, Nepali always present

## Still to do before release
- [ ] Rebuild backend image; restart worker and beat on deploy
- [ ] Choose a real SMTP provider and set `SMTP_*`, `EMAIL_FROM`
- [ ] Platform admin accounts still start with a temporary password (seed command)
- [ ] Commit, and merge after PR #1
