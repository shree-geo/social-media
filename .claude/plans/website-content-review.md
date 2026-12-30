# Website content review

29 December 2026. Branch `feature/website-content-review`. Every sentence on Home, About, Contact, Privacy, Terms and Delete your data was compared with the code, `docs/PRODUCT_OVERVIEW_AND_MARKET.md` (our objective) and the rule "every claim is true in the app today" (`website-ui.md`, launch list). "Checked" means read in the code, not tested by hand.

**Status:** the example note under the home page footer is removed. Nothing in sections 1 to 3 is changed yet; the owner reviews all proposed sentences at once, later (30 December 2026).

## 1. Sentences the app does not back up

| # | Where (`site.json` unless named) | It says | What the app does | Proposed English | Proposed Nepali (draft) |
|---|---|---|---|---|---|
| 1 | Home, `sale_order_1` | Pick the product and size without leaving the chat. | "Create order" opens its own page, `/orders/new`. The customer is filled in | Start the order from the chat. The customer is already filled in. | च्याटबाटै अर्डर सुरु गर्नुहोस्। ग्राहकको नाम आफैं भरिन्छ। |
| 2 | Home, `sale_order_text` | ...make the order beside the chat. | Same | When the customer says yes, make the order from the chat. | ग्राहकले हुन्छ भनेपछि च्याटबाटै अर्डर बनाउनुहोस्। |
| 3 | About, `about_order_title` | The order beside the chat | Same | From chat to order | च्याटबाट अर्डर |
| 4 | Home `sale_order_3`, About `about_order_text` | The bill is a PDF in Nepali or English. | One PDF, with English labels and a small Nepali title. No choice of language. Names in Nepali print correctly | The bill is a PDF you can send or print. | बिल PDF मा बन्छ, पठाउन वा छाप्न मिल्छ। |
| 5 | Home `staff_rider`, About `about_ex_riderSees` | Own parcels | The list opens on the rider's own parcels, but a rider can open and change every parcel. Cash is limited to own parcels | Parcels, cash at the door / Parcels | पार्सल, ढोकामा नगद / पार्सल |
| 6 | Home `ask_a2`, Terms `plan-and-price` | Price depends on staff and pages | A package can also limit products and orders per month | It depends on your package: staff, pages, products and orders each month. | प्याकेजमा भर पर्छ: कर्मचारी, पेज, सामान र महिनाको अर्डर। |

For 5 there is another way: keep the words and make the app limit riders to their own parcels. That is a backend change. **30 December 2026:** left open. Courier services such as Nepal Can Move are planned for later, so riders are looked at then. Until that, the sentence is still not exact.

## 2. Privacy and deletion: missing or not exact

A lawyer must see these.

| # | Where | Problem | Proposed English |
|---|---|---|---|
| 7 | `privacy.json`, what we keep, Activity | We also save the internet address and browser of each login and change | Activity: who changed what in the shop, when they logged in, and the internet address and browser they used. |
| 8 | `privacy.json`, visitors | "You only give us what you type in a form", but forms are also counted by internet address | You give us what you type in a form. We also count forms by internet address, to stop spam. |
| 9 | `privacy.json`, cookies | "Cookies only to keep you logged in and safe", but the language choice is a cookie too | We use cookies to keep you logged in and safe, and to remember your language. Dark mode is saved on your own device. We have no advertising cookies. |
| 10 | `privacy.json`, who can see it | Names a company for error reports. None is connected | Companies that run our servers and email. |
| 11 | `deletion.json`, what stays | Orders stay too (items, amounts, dates), without the name | Orders, bills and payment records, and the record of who changed what. An issued bill keeps the name and address on it. |

## 3. Our objective, and what the site does not say

The objective is: never lose a message or an order, and show the owner which channel brings money. The site covers the first. These are built and not mentioned:

- **Leads and follow-ups:** track a possible buyer, get a reminder, see why a sale was lost.
- **Owner's home page:** sales, money to collect, sales by channel, how fast the team replies.
- **Failed replies:** a list of messages that did not reach the customer, with "Send again".

Proposed: two boxes on About ("Do not forget a buyer", "See what brings money") and one question on Home. No new page.

## 4. Owner's decisions

1. **Tax bill.** For a shop marked as VAT registered, the PDF is titled "Tax Invoice / कर बीजक". Home and Terms say our bills are not IRD-approved tax bills. Ask an accountant; until then a plain "Invoice" title is safer. **Decided 30 December 2026:** keep "Tax Invoice"; the owner asks an accountant before launch.
2. **Meta approval.** The site offers WhatsApp, Messenger and Instagram as working today. Until Meta approves our app, only our own testers can connect. Do not open the site to shops before that.
3. **Price.** The site promises the price on the first call. Packages and prices are not written down.
4. **"You can ask for a copy"** (Terms, Privacy). There is no export tool; a person must do it by hand.
5. **Example numbers.** Without the note, "6 people wrote today" and "Rs 9,350" on Home have no label as examples. About still has its label.

## 5. Checked and correct

Stock down on confirm and back on cancel; three delivery ways; order follows the delivery; payment methods; wrong payment cancelled with a reason; joining a customer from two apps; giving a chat to one person; buyer, question or spam; the rest of the staff table; no courier booking; money goes to the shop; shops kept apart; extra days, read-only after expiry and messages still saved; encrypted keys; second login step; 12 months and 90 days; disconnect under Channels. Legal pages have the same sections in both languages.

## 6. Smaller wording points

- "Bill" on the website, "invoice" on the paused account page (`suspSafe`). Use one.
- App names are in Latin letters on Nepali pages, but in Devanagari in the browser title (`title_home`). Use Latin.
- 7 company details are still empty, and the Nepali needs a native reader.
