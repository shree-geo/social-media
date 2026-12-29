# Part B: website forms that really send

**Status, 29 December 2026:** B1 to B7 are committed on branch `feature/website-forms`, and the migration is applied to the development database. The two security fixes after it (log in and password forms; the address in the activity log) are committed too, and so is the fix for people being logged out while they work.

**Goal:** the contact form, the "Delete your data" form and "Check your request" work, and our team handles the requests in the admin console.

## Decided
- Contact requests are deleted 12 months after they arrive.
- Personal details in a deletion request are cleared 90 days after it is closed. Code, status and dates stay as proof.
- The deletion form gets one new required field: a phone or email where we can reach the person.
- A contact request is New or Handled, with a private staff note.
- All platform staff, Support too, handle both kinds of request.
- The alert email goes to the support email in admin Settings.
- Deleting a customer's data: a written guide and a tested server command (`app.cli delete-customer`), decided in B7.
- The contact and data deletion pages may use 255.5 KB of JavaScript, as the log in pages do. The other public pages keep 207.5 KB.

## Database model

One migration, `0017`, and one new file, `backend/app/models/requests.py`. Both tables use our normal id (UUIDv7) and times in UTC.

### `contact_requests`: one message from the contact form
- `id`
- `name`, `phone` (saved as +977...), `message`: required
- `shop_name`, `email`: optional
- `channels`: list of WhatsApp, Messenger, Instagram; may be empty
- `locale`: `en` or `ne`, so staff answer in the right language
- `status`: `new` or `handled`
- `staff_note`: optional, never shown to the visitor
- `handled_by`: link to the platform user; `handled_at`
- `request_key`: unique, so pressing twice saves once
- `created_at`, `updated_at`

### `deletion_requests`: one request to delete data
- `id`
- `code`: unique, such as `MLT-7K4F-9Q2M-X8TD`. Random, without 0, O, 1, I or L, so it is easy to read on the phone
- `source`: `form` or `meta`
- `who`: `customer`, `owner` or `staff`; optional, as in the form
- `identifier`: the phone, email or profile name they used
- `contact`: **new**, where we can reach them
- `shop_name`: optional
- `locale`: `en` or `ne`; empty for Meta
- `status`: `received`, `working`, `done` or `refused`, the same words the page shows
- `staff_note`: optional, for example why something could not be deleted
- `handled_by`: last staff member who changed it; `closed_at`: when it became done or refused
- `details_cleared_at`: when the 90-day clean-up ran
- `request_key`: unique; empty for Meta
- `created_at`, `updated_at`

### Rules the database itself checks
- Only the listed words are allowed in `status`, `source`, `who` and `locale`.
- `handled_at` is set only when the status is `handled`; `closed_at` only when it is `done` or `refused`.
- A request from the form must have `identifier`, `contact` and `request_key`, until its details are cleared.
- Length limits: short texts 120, email 254, message 2000, staff note 2000.

### Indexes
- Both tables: status with newest first, for the admin list.
- `contact_requests`: `created_at`, for the 12-month clean-up.
- `deletion_requests`: `closed_at`, only for rows not yet cleared.

### Who can read it
- The shop (tenant) database role gets no access at all to either table. Only the platform role can use them.
- There is no `tenant_id`, because the writer may not belong to any shop.

### Clean-up, once a day
- Contact requests older than 12 months are deleted.
- 90 days after closing, `identifier`, `contact`, `shop_name` and `staff_note` are emptied. The note goes too, because staff may write a name in it.

### Old Meta codes
- The migration copies them from the audit log as `source = meta`, `status = done`, with their first date. The audit log itself is not changed.
- Codes are compared in capital letters, so old codes keep working in the form.

### Not stored, on purpose
- IP address and browser details: the limits live in Redis and expire.
- Names, phones and messages in the audit log. It cannot be edited and is kept 3 years or more, so it gets only the request id and the status change.

### Undo
- Going back removes both tables and every request in them, so we take a backup first on the live server.

## Then, one step at a time (I show you, then stop)
1. **B1. Database:** the model above, its tests, and `docs/DATABASE.md`.
2. **B2. Public API:** send a contact request, send a deletion request, check a code (in the body, never in the address). Limits on Redis and a hidden trap field for spam.
3. **B3. Meta callback:** writes to `deletion_requests` as `done`.
4. **B4. Admin API, alert email and the daily clean-up.**
5. **B5. Admin page "Requests":** Contact and Deletion tabs, in English and Nepali.
6. **B6. Website:** the new contact field, connect the forms, test at `localhost:8095`, then switch them on.
7. **B7. Papers:** how to delete a person's data by hand, the privacy text (what we keep and how long), and `PUBLIC_PAGES.md`.

## Before we start
- New branch `feature/website-forms`, best made after pull request 7 is merged.
- `backend/` was off limits until now. Your approval covers only the files these steps need.

## Not in this plan
- Automatic deletion of a customer's or shop's data. Staff do it by hand.
