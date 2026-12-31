# When someone asks us to delete their data

For our team. Requests from the website are in the admin console, **Requests**, tab **Delete data**. A person can also call or write; then ask them to use the form on `/data-deletion`, or send it together with them, so they get a code.

**Who does it:** write the name here before launch. Steps 1, 2, 4 and 7 need the admin console. Steps 3, 5 and 6 need access to the server.

## 1. Start

Open the request and set it to **Working on it**. The person sees that when they check their code.

## 2. Check that it is really them

Deleting the wrong person's chats cannot be undone.

- They used a phone or WhatsApp number: call that number, or ask them to write from it.
- They used Messenger or Instagram: ask them to write to the shop again from that profile, with the code.
- They used an email: write to that address and wait for the answer.

Never ask for a password, a login code or a photo of an ID card. If you cannot check who it is, delete nothing: go to step 7.

## 3. Find them

On the server, in the project folder, with `$F` as in [`DEPLOYMENT.md`](DEPLOYMENT.md):

```bash
docker compose $F exec backend python -m app.cli find-customer 98XXXXXXXX
```

It looks in every shop, by exact phone or email, or by part of a name. A card that was merged is shown as its main card. Each line is one person in one shop. The same person can be in more than one shop: each needs its own steps 4 and 5, unless the request names one shop.

## 4. Tell the shop

The chat is the shop's too. Tell the owner that this person asked, and that the chat, address and notes will go. Ask the owner to finish or cancel open orders first; the command refuses until then.

## 5. Delete

First only look. This deletes nothing:

```bash
docker compose $F exec backend python -m app.cli delete-customer <id> --code MLT-XXXX-XXXX-XXXX
```

Check the name, the shop and the numbers. Then run the same line again with `--confirm` at the end. **There is no undo.** Then ask the shop to reload MyLeadToday: a chat that was open on a screen stays visible until then.

| Goes | Stays |
|---|---|
| Chats, photos, files, and the raw copies from Meta | Bills that were issued, as they were printed, with name and address. The database does not allow changing them |
| Name, phone, email, addresses, profiles, notes, tags | Orders and payments: items, amounts, dates. The name becomes "Deleted customer" |
| Leads and follow-ups | The shop's activity log. It can hold the name, phone or email from when staff added or changed the customer, and reasons or notes staff wrote when they changed an order or delivery |
| Address, contact and notes on orders and deliveries | Messages inside WhatsApp, Messenger and Instagram. Only the person can delete those |

If it says that a message is still being handled, wait about an hour. If one delivery from Meta held messages of two people, its raw copy goes for both; the other person's chat stays.

If it says that file storage did not answer, nothing was deleted from the database. Run it again.

If the person writes to the shop again later, a new customer starts. That is right.

## 6. Other places

- **Our contact form.** If they also wrote to us there, open the database shell (see [`DEPLOYMENT.md`](DEPLOYMENT.md) §6), look first, then delete:

  ```sql
  SELECT id, name, created_at FROM contact_requests WHERE phone = '+97798XXXXXXXX';
  DELETE FROM contact_requests WHERE id = '<id>';
  ```

- **Our own mailbox and phones.** Delete the emails and chats we had with them, after step 7.
- **Backups.** Nobody edits a backup. After restoring one, repeat step 5 for every request closed since the day of that backup.

## 7. Close and answer

| What happened | Status | Staff note |
|---|---|---|
| Everything went | **Done** | Not needed |
| Orders, bills or activity log entries stayed | **Could not delete some** | What stayed and why |
| We could not check who it is, or found nothing | **Could not delete some** | Say which |

Then **write to the person** at the phone or email in the request. The website tells them we did, and nothing is sent automatically. Do not write their name or phone in the staff note.

90 days after closing, the personal details in the request are removed by themselves. The code, the status and the dates stay as proof.

## Shop owners and staff

- **One staff member:** the shop owner switches off the login under Staff. Name, email and phone stay, because the activity log and old orders point to them.
- **Removing a login's details, or a whole shop:** there is no command for this yet. Do not try it by hand in the database; ask a developer.

## Requests from Meta

They are finished by themselves: the connection to that Facebook account is cut, and the person gets a code. They show as **Done** and cannot be changed. If the person also wrote to a shop as a customer, they need the form.
