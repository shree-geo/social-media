# MyLeadToday in Nepal: Feasibility and Competitors

**Verdict: conditional go.** Feasible, but not a first mover, and the market is small-ticket.
Label key: **[V]** vendor claim, untested · **[O]** official source · **[S]** secondary or news · **[?]** unverified or conflicting.

---

## 1. Summary

- Demand is real: Nepali selling runs on Facebook, Instagram, TikTok and WhatsApp DMs, with cash on delivery (COD) as the trust method.
- At least 5 local products already offer chat-to-order. Prices are free to about Rs 2,500 a month.
- Our narrow edge: Nepali invoices and dates, void-not-edit payment trail, reply-speed dashboard, WhatsApp window handling.
- We are behind on courier booking, AI replies, mobile app, and account basics (password reset, MFA, backups).
- Biggest blocker: **Meta approval status is unknown.**
- Decide with evidence we don't have yet: Meta approval, a price test, seller interviews.

---

## 2. Competitors in Nepal [V]

| Product | Channels | Courier booking | Payments listed | AI | Price (Rs/month) |
|---|---|---|---|---|---|
| **MyLeadToday** | WhatsApp, Messenger, Instagram | No | Manual record only | No | Not decided |
| Kinbox | Instagram, Messenger | Pathao | COD, eSewa, Khalti, Fonepay, bank | Yes (Nepali + English) | Free; 999; 2,499 |
| Adyvance | FB, IG, WhatsApp, TikTok, web chat | Pathao, Nepal Can Move | COD, eSewa, Khalti, Fonepay | Not stated | Free; 990; 1,549 |
| Nepzio | FB, IG (Android app) | 7 couriers | COD, eSewa, Khalti, Fonepay | Not stated | Free; about 1,000–2,000 |
| Sociair Commerce | FB, IG, WhatsApp, TikTok | Partner assignment | Not specified | Yes | Not public (enterprise) |
| Pathao Commerce | FB, IG, TikTok (press); [?] | Pathao (own) | Settled via Pathao | Not read | 2% commission |

**Smaller or adjacent**
- Sellion: manual order log, Rs 499–999. Looks unreliable (placeholder phone number).
- Sajilo Mitra: AI chatbot with quote-to-invoice, custom price.
- Bolnivo: AI booking bot for services, Rs 4,999–19,999.
- Sparrow SMS, NConnect AI: messaging and setup services, not direct rivals.
- Saauzi: vendor exists, unverified as a chat-to-order competitor.

**Global tools**
- About $49–80 a month (Rs 7,400–11,900) plus Meta fees: Zoko, Wati, respond.io.
- Billed in USD, no Nepali or courier features seen.
- Bangladesh tools (e.g. SeloraX) have deeper features; none seen operating in Nepal.

**Competitor facts to remember**
- No competitor page mentions Nepali dates or IRD-compliant invoices (they may just omit it).
- Pathao Commerce launched 9 Aug 2026 and claims 600+ merchants in two weeks (company-reported). It has courier distribution we can't match.
- No traction, funding or shutdown data found. No product was tested.

---

## 3. Where we stand out / where we're behind

**Stand out**
- English and Nepali PDF invoice with Nepali dates.
- Payments are voided, never edited (fits the new 5-year records rule).
- Per-channel reply-speed dashboard.
- WhatsApp 24-hour window and template handling.
- Strict separation between businesses.

**Behind**
- Courier booking and tracking (standard in 3 of the 5 rivals).
- AI replies in Nepali (now a common claim).
- No mobile app (Nepzio is mobile-first).
- No broadcasts, no COD risk checks, no free tier decided.
- No password reset, MFA, monitoring or backups.

---

## 4. Market

- **Reach:** about 15M Facebook users, 4–5M Instagram [S, DataReportal 2026/2027].
- **Do not quote:** Messenger, WhatsApp, Viber or TikTok user counts. No reliable figures.
- **Sellers:** no official count of social sellers. MSMEs are 99.8% of establishments (2018 census).
- **Registered online sellers [?]:** 950 (Jul 2025), 1,530 applied / 345 approved (Aug 2026), 384 (Oct 2026). Sources conflict.
- **Location:** over 90% of active online merchants are in Kathmandu Valley.
- **Market size:** estimates conflict ($0.8B to $1.3B). Treat as unknown.
- **Incumbent is free:** WhatsApp Business app, Messenger, notebook or Excel.
- **Digital skill is low:** only 17.8% of 321 surveyed MSMEs view technology positively.

---

## 5. Payments and couriers

- **Payments:** QR is the top retail method (326M transactions, NPR 958bn) [O]. A QR or bank transfer gives software no event, so manual recording is the right start.
- **eSewa / Khalti APIs:** redirect plus status lookup. No payment-link API, no signed webhook found. Khalti caps live payments at Rs 200 until KYC.
- **Fonepay, IME Pay, connectIPS:** docs not verified.
- **Licence risk:** holding or routing seller money likely needs an NRB payment licence. Avoid it.
- **Couriers:**
  - Nepal Can Move: documented API (orders, tracking, COD tickets, webhooks, 1,000 orders/day).
  - Pathao Nepal: public API unconfirmed. Ask Pathao.
  - Others: no verified API.
- **COD:** no reliable Nepal COD or return rate found.
- **Best first build:** courier-agnostic shipment and COD ledger, then Nepal Can Move, then "verify pasted transaction code".

---

## 6. Rules

**Billing (IRD)**
- Working e-billing/CBMS threshold: **Rs 20 crore turnover** (mid-Apr 2026) [S]. Other figures (Rs 10 crore, 25 crore) conflict [?].
- Most of our target sellers are far below it.
- Unclear whether software that prints tax invoices must be IRD-listed.
- **Until cleared:** label PDFs "order invoice" or "receipt", not "tax invoice".

**E-commerce Act**
- In force 2025 (Act 2081 BS). Sellers on social media must register.
- Penalty amounts conflict across sources [?].
- Sellers closing sales only by DM may fall outside it (open question).
- 2026 guidelines: e-invoices even for cash sales, 5-year records, 15-day complaints, 7-day refunds.

**Privacy**
- Privacy Act 2018 needs consent. No cross-border transfer ban found. 2025 cloud directives not read.

**Legal caution:** a storefront or checkout would change our legal position. Get advice first.

---

## 7. Meta access and money

- **Meta approval:** unknown for us. Not verified: Nepali company documents, Tech Provider, Embedded Signup, App Review. No restriction found.
- **WhatsApp pricing:** Meta's page (updated 15 Dec 2026) says Nepal got its own price market from 1 Oct 2026. Aggregators still show the old bucket [?].
- **Rough rates (second-hand):** marketing about $0.073, utility and service about $0.0034 per message. Check Meta's rate card before pricing.
- **Broadcasts are costly** at that marketing rate. Delay them.
- **Paying Meta from Nepal:** NPR is not a Meta billing currency. Dollar-card limits are unclear (about $500/year ordinary, $3,000 prepaid, $10,000 exporters; social posts only) [?]. Confirm with a bank.
- **Platform risk:** Nepal blocked Facebook, Messenger, Instagram and WhatsApp on 4 Sep 2025; lifted 9 Sep. Viber and TikTok were exempt.
  - Keep customer, order and payment data exportable.
  - Keep a manual order entry screen.

---

## 8. Price points

- Local rivals: free to about Rs 2,500. Common paid plan: Rs 990–1,549.
- Global tools: Rs 7,400–11,900 (38–60% of the Rs 19,550 monthly minimum wage).
- A plan above about Rs 2,500 needs a clear reason (teams, several brands, compliance records).
- A free or very cheap entry tier is probably needed.
- Our differences suit a mid-price team plan more than solo sellers [hypothesis].
- No survey of Nepali SME software spending found.

---

## 9. Verdict by dimension

| Dimension | Verdict | Why |
|---|---|---|
| Market | Moderate, positive | Large reach; seller counts small and conflicting; demand for our exact job untested |
| Product | Partly ready | Records, Nepali PDFs, audit trail exist; courier, AI, mobile app, live testing missing |
| Regulatory | Manageable | Manual payment recording avoids licensing; invoice labelling and Act coverage need advice |
| Technical | Feasible, security gap | Nepal rails are API-light; password reset, MFA, backups, Meta approval missing |
| Commercial | Weakest | Low prices, free tiers, courier-owned rival, dollar payment friction, no willingness-to-pay data |

**Best position:** sellers who must show records (Nepali invoices, payment history) and run several channels or staff.
**Worst position:** a cheaper copy of Kinbox for solo sellers.

---

## 10. Next steps

1. Confirm Meta access first (business verification, Tech Provider, App Review).
2. Close account basics: email and password reset, MFA, monitoring, backups.
3. Try Kinbox, Adyvance, Nepzio and Pathao Commerce yourself.
4. Ask an accountant or IRD about invoice labelling and software listing.
5. Interview 15–20 Valley sellers; test prices around Rs 0, 999 and 2,000.
6. Build the shipment and COD ledger, then Nepal Can Move.
7. Hold AI, broadcasts and payment collection until interviews show demand.

## 11. Questions for local sellers

- Orders per day? How many get lost in DMs?
- Do they invoice at all? Would a Nepali invoice help?
- Own eSewa/Khalti merchant account, or personal wallet or bank QR?
- Which couriers? How painful is COD reconciliation?
- What do they pay now? Would they pay Rs 1,000 or 2,000?
- Did the Sept 2025 ban cost them sales?

---

## 12. Main sources

- **Official:** NRB Payment Systems Oversight Report 2024/25; NRB forex; Meta WhatsApp pricing page; eSewa and Khalti docs; Pathao Nepal merchant terms.
- **News:** Kathmandu Post (Jul 2025, Jan 2026, Jul and Aug 2026), Kantipur (Oct 2026), Sutra News and epardafas (Apr 2026), Politico (Sep 2025).
- **Estimates:** DataReportal Digital 2026 and 2027; ECDB.
- **Vendor pages [V]:** kinbox.com.np, adyvance.com, nepzio.com, sociair.com, sellion.app, selorax.io, zoko.io, wati.io, respond.io, tiggapp.com/ird.
- **Not read:** IRD notices, E-commerce Act text, NRB circulars. Verify legal points before using them in sales material.

Full details and links: `research_notes/Nepal feasibility and competitors/`.
