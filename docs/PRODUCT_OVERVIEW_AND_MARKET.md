# MyLeadToday: Product Overview, Gaps and Market Position

Audience: the whole team (product, business, engineering). Purpose: one shared picture for planning, new ideas, new features and go-to-market.

**How to read the labels**
- **[Code]** means read in the source, not run or tested live. "Built" below always means this.
- **[Doc]** means stated in the repo's documents only.
- **[Research]** means found on the web in Dec 2026. Most sources are vendor blogs and comparison sites, so treat figures as indicative and re-check before using them in a pitch or contract.
- **[Idea]** means our own suggestion, not evidence.

Product name: **MyLeadToday** (repo and packages still say "SocialCommerce").
Status: in development since 2026-10-28. A test server is documented, not confirmed running. No evidence of real customers yet.
Last updated 2026-12-22, after the "complete the existing features" work (pull request #1, not yet merged). Sections 2, 3 and 7 reflect it; sections 4, 6 and 8 are unchanged research.

---

## 1. Objectives, problems solved, use cases

**One line:** a shared business inbox for WhatsApp, Messenger and Instagram that turns each chat into a tracked sale: customer, lead, order, invoice, delivery, payment.

**Core flow**
```text
Chat → Customer → Lead → Order → Invoice → Delivery → Payment → Customer history + dashboard
```

**Business objectives** [Doc]
- Never lose a customer message or an order.
- Show the owner which channel actually brings money.
- Sell as a subscription (packages, expiry, plan limits), onboarded by our own team.

**Problems it solves**
- Orders get lost in scattered chats and phones.
- One customer, several channels, no single history.
- Staff retype order details from chats.
- Owners can't see who has paid, what was delivered, or which staff member is slow.

**Who uses it**

| User | What they do |
|---|---|
| Platform team (Super Admin, Admin, Support) | Create businesses, set packages and dates, record subscription payments |
| Owner / Admin | Connect channels, add products and staff, see everything |
| Manager, Sales | Reply, manage leads and orders |
| Delivery (rider) | Update deliveries, record cash on delivery (own deliveries only) |
| Accountant, Viewer | Invoices and payments, or read-only |
| End customers | Not users. They just message the business |

**Main use cases:** reply from one inbox; mark a chat as lead, support or spam; build a lead with products and a follow-up date; convert it to an order; issue a PDF invoice; send a delivery; record cash, eSewa, Khalti, Fonepay, bank or cheque payments; see sales, dues and reply speed.

**What a "lead" means here:** a possible sale being tracked (stages New, Contacted, Interested, Negotiating, then Won or Lost). Won happens only by converting it to an order. Lost needs a reason.

---

## 2. Existing features

### 2.1 Built and complete [Code, with tests for most]

| Area | What works |
|---|---|
| Platform admin | Create businesses, packages and prices, subscriptions (Trial, Active, Grace, Expired, Suspended, Cancelled), record subscription payments, reset owner login. **Overview** page: monthly recurring revenue, at-risk amount, running-out-soon and overdue lists with owner contact (admins only, not Support). **Failed incoming messages** page: deliveries that gave up after 8 tries, with a "Send again" button |
| Plan limits | Users, products, channels and monthly orders checked in one place |
| Login | Temporary password shown once (7 days), forced change, lockout, rotating sessions, CSRF |
| Roles | 7 roles, 24 permissions, checked on every request |
| Staff management | Add, edit, change role, turn off and on, reset login; seat limit checked; a turned-off person is signed out on their next request. Owner changes need an Owner |
| Tenant isolation | Database-level (Postgres row security) with tests |
| Channels | Facebook Messenger, WhatsApp Cloud API, Instagram DMs; connect wizards; daily health check plus a "Check now" button; disconnect |
| Reply rules | 24-hour WhatsApp window, WhatsApp templates after it, Meta "human agent" tag (behind a switch until Meta approves) |
| Inbox | One thread per customer, live updates, unread, assign, classify (lead, support, spam), failed-send handling |
| Customers | Auto-create from chats, phone and email matching, duplicate suggestions, merge and undo, notes |
| Leads | Stages, owner, products, follow-up reminders, timeline, board view, lost reasons, one-click convert to order |
| Products | Variants, prices, tax rates, stock movements, photo, website link |
| Orders | From lead, phone or walk-in; fixed status flow with history; stock leaves at confirmation and returns on cancel or return |
| Invoices | Issued from an order, bilingual PDF (English and Nepali), numbering per fiscal year, cancel only if unpaid |
| Deliveries | Own staff, courier (name only) or pickup; status trail drives the order status; rider mobile view; cash on delivery at the door |
| Payments | Cash, COD, eSewa, Khalti, Fonepay, bank, cheque; partial payments; refunds; never edited, only voided with a reason; balances calculated from records |
| Dashboard | Sales, money received, dues, funnel, channel performance, sales by lead source, lead win rate, reply speed per channel, Nepali dates |
| Safety | Audit log writes, idempotency keys on orders, payments and messages, webhook retry with dead state, encrypted channel tokens, every API route needs a login (tested) |
| Activity screen | Owner and Admin see who did what, newest first, as a table with filters and paging, in plain language |
| Not sent screen | Replies that failed to reach the customer, with a safe "Send again" (asks first when it may already have arrived; blocked when the window is closed or the channel is off) |
| Business details | Owner and Admin edit name, PAN/VAT, address, phone, email and invoice footer in Settings; audited; used on new invoices only |
| Paused account page | A suspended or cancelled owner sees a clear "your account is paused" page with contact details |
| Public site | Home, about, contact, privacy, terms, data-deletion pages |

### 2.2 Incomplete or partly built

| Feature | State |
|---|---|
| Onboarding hand-over | Login details generated, but sent by hand (copy-paste message). No email |
| Setup checklist | Works: 7 steps, each turns green by itself, and the next step's button shows. The "test message" step re-checks the channel |
| Human-agent tag | Built, off until Meta grants the permission |
| WhatsApp, Instagram live use | Built, not confirmed live. Needs Meta approvals. The "Check now" and templates paths were tested only against a stand-in for Meta |
| Admin console "Reset login" | Built and tested by code, not clicked through in a browser |
| Phone layout of the newest screens | Not checked (Activity, Not sent, Business details, admin Overview) |

### 2.3 Not built [Doc and Code]
Quotations; follow-up automation (staff get a reminder, nothing is sent automatically); AI (extraction, product matching, suggested replies); payment gateways; courier APIs; TikTok; data export and tenant deletion; installable app (PWA) and push; frontend tests; monitoring and automated backups.

---

## 3. Gaps in existing features

**Status after the latest work.** Fixed items stay listed so the history is clear.

| # | Gap | Status |
|---|---|---|
| 1 | No email, password reset or email verification | **Closed.** Set-password links, forgot password, email confirmation, renewal reminders and security notices, all sent from a retrying outbox. Needs a real SMTP provider in production |
| 2 | Can't disable or re-role staff | **Fixed.** Staff screen edits, role changes, turn off and reset; sessions end immediately |
| 3 | No MFA, even for platform admins | **Closed.** Authenticator-app login: required for our team, optional for businesses, with recovery codes and admin reset |
| 4 | Suspended owner is fully blocked | **Fixed.** Owner sees an "account paused" page with contact details. Support phone and email are not set yet in the admin console, so it says details will be published soon |
| 5 | Invoice and order totals could drift | **Fixed.** Items and delivery fee lock once an invoice is issued; a test covers it |
| 6 | Fiscal-year numbering is approximate | **Fixed.** Uses real 1 Shrawan start dates |
| 7 | No audit viewer, export or deletion | **Partly fixed.** Activity screen exists. Data export and business deletion do not |
| 8 | Silent failures | **Partly fixed.** Dead incoming messages and "not sent" replies have screens. Error tracking and alerts do not exist |
| 9 | One host, manual backups, one encryption key copy | **Open** |
| 10 | Stock checked at confirmation, not at order creation | **Open** |
| 11 | Thin tests | **Partly fixed.** Added tests for retries, the daily subscription job, merge rules, invoice page and access control. 302 backend tests pass. No frontend tests |
| 12 | Docs lag the code | **Partly fixed.** Instagram and WhatsApp templates now shown as built in the architecture doc. The lead pipeline wording was not rechecked |

**Newly noticed and fixed along the way:** the setup checklist's next-step button was stuck behind a step that had no screen (business details); incoming webhook errors had no screen; there was no way for an owner to edit PAN/VAT and address.

---|---|---|
| 1 | No email, password reset or email verification | A forgotten password has no self-service path |
| 2 | Can't disable or re-role staff | A leaver keeps access |
| 3 | No MFA, even for platform admins | One stolen password exposes every business's setup |
| 4 | Suspended owner is fully blocked | The spec says the owner should still see a "contact us" page |
| 5 | Invoice can be issued on a NEW order, and the order stays editable | Invoice and order totals could drift. Needs a test and a rule |
| 6 | Fiscal-year numbering is approximate | Code comment says to replace it before invoicing goes live |
| 7 | No audit viewer, export or deletion | Privacy promises on the public pages need a working process |
| 8 | Silent failures: no error tracking or alerts; dead and "delivery unknown" items have no screen | A stopped worker would go unnoticed |
| 9 | One host, manual backups, one encryption key copy | A disk failure or lost key is unrecoverable |
| 10 | Stock is checked at confirmation, not at order creation | Staff learn about shortages late |
| 11 | Thin tests on dashboard, merge, invoices, sweepers; none on the UI | Regressions in the most visible areas |
| 12 | Docs lag the code (leads, templates, Instagram still shown as "later") | Misleads new team members |

---

## 4. Market: similar products [Research]

Short answer: there are two families, and this product sits between them.

**Family A: WhatsApp / omnichannel inbox tools (global).** Strong on channels and automation. They stop at the conversation (CRM, broadcasts, bots). Orders, invoices, delivery and payments are not their core.

| Product | Channels | Price signal (USD) | Notes |
|---|---|---|---|
| Respond.io | WhatsApp, Instagram, Messenger, TikTok, Telegram, Viber, email, voice and more | Starter about $99/mo; Growth $199/mo (10 users, 1,000 monthly active contacts) | Most complete; priced by active contacts; no markup on Meta fees (vendor claim) |
| WATI | WhatsApp-led | Growth about $59; Pro $149 for 5 users, +$39 per extra user | Shopify tools; a competitor claims it marks up Meta fees |
| Zoko | WhatsApp, Instagram, Messenger | Starter about $50 plus per-conversation fee; Elite about $115 | Built around Shopify stores |
| Interakt | WhatsApp | Not captured | WhatsApp-first for Indian stores |
| SleekFlow, Kommo, Trengo | Multi-channel CRM | About $64 to $75 and up | General sales and support |
| Zoho Desk, Freshdesk, Zendesk | Support desks with WhatsApp, Instagram, Messenger on mid plans | Zoho $7 to $40 per user; Freshdesk Omni $29 to $119 | Ticketing, not selling |
| Chatwoot | Open-source shared inbox | Not captured | Self-hostable alternative |

**Family B: South Asian "f-commerce" order tools (Bangladesh).** Closest in idea: Messenger, Instagram and WhatsApp chats turned into cash-on-delivery orders. Examples: Omnikyo, Digitrix Labs, RetailersPOS, SeloraX, Fcomation. They add one-click courier booking through courier APIs (Steadfast, Pathao, RedX), tracking, COD settlement matching, profit tracking, and AI agents that confirm COD orders and answer in Bangla.

**Nepal specifically:** at least five Nepal-built or Nepal-marketed products offer a chat-to-order workflow: **Kinbox** (Rs 0 / 999 / 2,499 a month), **Adyvance** (Rs 0 / 990 / 1,549), **Nepzio** (about Rs 0 to 2,000), **Sociair Commerce** (enterprise, no public price) and **Pathao Commerce** (launched 9 Aug 2026, 2% commission). All claims are vendor-stated and untested. See `reports/Nepal feasibility and competitors.md` for the comparison and sources.

### 4.1 Comparison

| | Global inbox tools | Bangladesh f-commerce tools | **MyLeadToday** |
|---|---|---|---|
| Shared inbox, 3 channels | Yes | Yes | **Yes** |
| Lead pipeline | CRM-style | Light | **Yes** |
| Orders and stock | Via Shopify links | Yes | **Yes** |
| Invoice PDF | No | Some | **Yes, Nepali and English** |
| Delivery tracking | No | Yes, with courier APIs | **Manual records only** |
| Payments | No | COD, wallet advance | **Manual records, Nepal methods, void trail** |
| Auto-booking couriers | No | Yes | **No** |
| AI replies / order capture | Yes (paid add-ons) | Yes | **No** |
| Broadcast campaigns | Yes (core revenue) | Some | **No** |
| Nepali language, dates, methods | No | No (Bangla) | **Yes** |
| Price level | USD $50 to $200+ | Not captured | **Not decided** |

---

## 5. What makes this app stand out

**Already built** [Code]
1. **Whole sales chain in one tool.** The inbox tools stop at the chat; this one carries it through to the payment.
2. **Built for Nepal:** English and Nepali (Devanagari) invoices, Nepali dates, eSewa, Khalti and Fonepay as payment methods, Nepali fiscal year numbering, Kathmandu time.
3. **One customer, one history** across WhatsApp, Messenger and Instagram, with safe duplicate matching (suggest, never auto-merge, undo available).
4. **Money you can trust:** payments are never edited, only voided with a reason; balances come from records; every important action is audited.
5. **Rider-friendly:** phone view for deliveries, cash collected at the door recorded against the delivery.
6. **Reply speed per channel** and chat-to-lead-to-order funnel, so owners see which channel and which staff member earns.
7. **Handles Meta's rules:** the 24-hour window, templates, human-agent tag, in the reply box.
8. **Strict separation between businesses** at database level, tested.
9. **Hand-held onboarding** for non-technical owners: our team sets up the account and sends a ready-to-paste login message.

**Concept behind it** [Doc]: "capture every conversation and order, and keep an accurate record of what was delivered and paid. Payment and delivery happen in the real world; the system records them." This manual-record approach avoids dependence on payment and courier APIs that may be missing or immature in Nepal, though it also means less automation than the Bangladesh tools.

---

## 6. Context that affects planning [Research]

- **Channel mix:** Facebook dominates social traffic in Nepal (about 94% share of social referral traffic per StatCounter, Oct 2026) and Instagram is under 1% by the same measure. *That is a traffic share, not a user count, but it suggests Instagram support matters less than WhatsApp and Messenger for Nepal.* TikTok is not measured there. Worth checking with local sellers.
- **WhatsApp costs:** Meta charges per delivered message since July 2025, by category and country. Messages customers send are free. Per secondary sources, from Oct 1 2026 free-form replies inside the 24-hour window are billable after 1,000 per number per month. A Click-to-WhatsApp ad reply opens a free window of up to 7 days. *Check Meta's pricing page before setting prices.* Competitors that add a markup or per-contact charge give room to price differently.
- **Tax billing rules:** Nepal's IRD requires approved billing software connected to its CBMS system above a turnover threshold. Sources disagree on the threshold (Rs 10 crore, Rs 20 crore, and a FY 2026-27 budget mention of Rs 10 crore for e-invoices). Our invoices are **not** IRD-approved software. Small sellers below the threshold may be fine. Larger ones cannot use the invoices as their official bill. *Confirm with an accountant or IRD.*
- **Payments and couriers:** eSewa and Khalti have developer gateways (community libraries exist). I could not confirm public courier APIs for Nepal (a community post asks for one). The Pathao API I found documents Bangladesh. *Verify per courier.*

---

## 7. Potential features to strengthen the product

Ordered by estimated value for effort. All are **[Idea]** unless a market signal is noted. Each keeps to the core: chat to cash.

**A. Remove launch blockers first (not new ideas, but they unlock sales)**
1. ~~Email sending, password reset, expiry reminders~~ (done).
2. ~~Staff edit, disable, role change~~ (done). MFA is done too.
3. Monitoring, error alerts and automated backups.

**B. Nepal-specific strengths (hardest for global tools to copy)**
4. **IRD-ready billing:** VAT and PAN fields, official invoice layout, then CBMS integration with an approved partner or approval route. Opens the larger SME segment. *Market signal: CBMS rules above.*
5. **Wallet payment links and QR (eSewa, Khalti, Fonepay)** sent in chat, with payment recorded automatically. Today it is manual.
6. **Nepali-language order capture:** read "20 ota 4 feet ko table chahiyo" style messages (Nepali, Roman Nepali, English), suggest products and quantities, human confirms. *Market signal: Bangladesh tools sell Bangla AI agents. The spec already designs this with human approval.*
7. **Courier booking** with Nepali couriers where APIs exist, with COD settlement matching. *Market signal: the core of the Bangladesh tools.*

**C. Selling inside the chat**
8. Send a product card (photo, price, link) from the catalogue into a chat.
9. Saved replies and quick answers (opening hours, delivery charge, payment details).
10. Customer order-tracking link and automatic WhatsApp order, payment and delivery updates using utility templates.
11. Automatic follow-ups for stalled leads and unpaid dues (already designed as manual, approval or automatic).

**D. Owner value**
12. Daily owner summary on WhatsApp: waiting customers, unpaid COD, deliveries due.
13. Credit ledger ("udhar") for repeat customers, since many Nepali SMEs sell on credit.
14. Profit per order (cost price) and per channel. *Market signal: Bangladesh tools advertise profit tracking.*
15. Installable phone app (PWA) with push alerts for new messages.

**E. Growth and revenue**
16. Broadcast campaigns with opt-in and template approval, usage-priced. *Market signal: this is the main revenue line for global WhatsApp tools, but it also adds Meta cost and compliance work.*
17. Facebook comment-to-DM and live-sale order capture. *Needs local validation.*
18. TikTok: keep as lead source until approved APIs exist.
19. Self-service sign-up with online subscription payment, once manual onboarding stops scaling.

**Suggested first slice** [Idea]: A, then 4 to 7. That makes the product complete enough to charge for, and hard for global tools to match locally.

---

## 8. Revenue and positioning notes [Idea, to be validated]

- **Price gap:** global tools start around USD 50 to 200 per month plus Meta fees. A Nepali SME plan in NPR, with Meta costs shown separately, may be an advantage. The current packages and prices are not documented. Decide them.
- **Model options:** flat plans by users and channels (today's design), or by active customers (the respond.io style). Add-ons: extra channels, invoice compliance, AI.
- **Who pays most:** sellers with staff, riders and COD volume (they need the whole chain), not solo sellers who only need a chat.
- **Go-to-market:** staff-assisted onboarding suits a first set of pilot businesses, and it doubles as research. Collect their real order volumes and payment mix before building B and E.
- **Dependencies on others:** Meta approvals (business verification, App Review, Tech Provider) gate every real connection. This is the longest lead-time item.

---

## 9. Decisions needed from the team

1. Pilot customers: who, how many, and by when?
2. Meta approval status and who owns it.
3. Package names, prices (NPR) and limits.
4. Is IRD-approved billing in scope for the first release, and for which business size?
5. Email provider choice, and who owns email, reset and reminders.
6. Which of section 7 goes first.
7. Are quotations still wanted, or do leads replace them?
8. Where is the production environment, and who watches it?

---

## 10. Sources (read Dec 2026; indicative only)

- Respond.io comparison of Interakt alternatives (vendor): https://respond.io/blog/best-interakt-alternatives
- WhatsApp CRM price ranking: https://hackceleration.com/labs/best/whatsapp-crm
- Zoho Desk and Freshdesk pricing guides: https://superdupr.com/blog/zoho-desk-pricing, https://deskwoot.com/blog/freshdesk-pricing
- Bangladesh f-commerce: https://reoncorelabs.com/insights/f-commerce-order-management, https://www.omnikyo.com/f-commerce-order-management, https://digitrixlabs.io/blogs/best-ecommerce-f-commerce-order-management-software-bangladesh, https://selorax.io/industries/ecommerce, https://fcomation.com/
- WhatsApp pricing: https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing, https://reflektlab.ai/blog/whatsapp-business-api-pricing/, https://usezentalk.com/blog/whatsapp-business-api-pricing-2026/
- Nepal social media share: https://gs.statcounter.com/social-media-stats/all/nepal
- Nepal e-invoicing and CBMS: https://dddinvoices.com/learn/e-invoicing-nepal, https://finoracloud.com/blogs/ird-compliant-vat-billing-in-nepal-what-every-business-owner-should-know

**Not researched or low confidence:** hands-on testing of Nepali competitors, Instagram and TikTok usage by Nepali sellers, courier API availability in Nepal, current Meta approval requirements, exact IRD thresholds.
