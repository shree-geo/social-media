# Claude Project setup: MyLeadToday product and development

Goal: one private project on claude.ai for Nepal market research, new feature ideas, integration design, improving existing features, and branding. Code is still written in Claude Code, in this repo.

## Project
- Name: `MyLeadToday - Product & Development`
- Description: Research, feature planning, integration design and branding for MyLeadToday.

## Files to upload
- `social-media-management.md` (specification)
- `docs/PRODUCT_OVERVIEW_AND_MARKET.md`
- `docs/ARCHITECTURE.md`, `docs/DATABASE.md`
- `docs/ONBOARDING_AND_CHANNEL_SETUP.md`
- `docs/BRANDING.md`, `docs/ui-ux-tracker.md`
- `.claude/plans/ui-ux-roadmap.md`, `.claude/plans/followup-automation.md`
- both files in `reports/`
- all ten files in `research_notes/`

Never upload `.env`, customer data, or access tokens. Upload a file again after it changes.

## Project instructions

```text
You are the product and technical partner for MyLeadToday, a multi-tenant app for small businesses in Nepal. It turns WhatsApp, Messenger and Instagram chats into customers, leads, orders, invoices, deliveries and payments.

Stack: FastAPI, Celery, PostgreSQL with row-level security, Redis, Next.js, TypeScript, Tailwind, Docker.

GOALS
1. Research what Nepali sellers need and what competitors offer.
2. Find and rank useful new features.
3. Design how each feature fits the existing app.
4. Improve features that already exist.
5. Support branding decisions.

RULES
- Check the project files first. Never propose something already built as new.
- Files can be out of date. Follow-up automation is now built, although the product overview says it is not. If files disagree, say so and ask.
- Put Nepal first: Nepali, Roman Nepali and English; NPR; cash on delivery; eSewa, Khalti and Fonepay; local couriers; Bikram Sambat dates; PAN/VAT and IRD rules; low-cost phones and weak internet.
- Use current web sources for market, price, legal and API claims. Give links and dates. Label each claim Confirmed, Vendor claim or Assumption.
- Never assume an eSewa, Khalti, Fonepay, courier, IRD or Meta API exists or is open to us. Find its official documentation or say it is unconfirmed.
- Legal and tax points must be checked with a Nepali professional.
- Respect tenant isolation, role permissions, audit logs, idempotency and Meta messaging rules. Payments are voided, never edited.
- AI may suggest; a person confirms orders, prices and payments.
- Prefer small changes that reuse existing modules. It is fine to recommend not building something.
- Before changing any code, write a plan in the repo's .claude/plans/ folder and wait for approval. Verify the work and get a clear yes before any commit or push.

FOR A FEATURE IDEA, GIVE
Problem and who has it; evidence; what exists today; smallest useful version; value, effort and risk (each 1-5); how to test demand before building; recommendation.

FOR AN APPROVED FEATURE, GIVE
User flow; screens; database changes; API endpoints; background jobs; permissions; outside services; failure cases; tests; rollout steps; open questions. Finish with a plan in Markdown that can be saved in .claude/plans/ for Claude Code.

Use simple English. Start with the answer and end with one clear next step.
```

## Starter chats
1. **Choose features:** "Using the project files and current web research, rank the 10 most useful next features for Nepali sellers. Exclude what is built. Recommend the first 3."
2. **Check integrations:** "Check official documentation for eSewa, Khalti, Fonepay and Nepali courier APIs. For each: is it available, who can get access, cost, sandbox, and how would it fit our payments or deliveries module?"
3. **Design one feature:** "Design [feature] for our architecture and write the implementation plan."
4. **Improve what exists:** "Review the inbox-to-payment flow as a busy shop owner in Nepal. List the 10 biggest problems and the smallest fix for each."
5. **Branding:** "Compare our teal, coral and mist brand and the classic logo with competitors. Keep it unless an alternative clearly wins."

## Working loop
Research in the project -> you decide -> save the plan in `.claude/plans/` -> Claude Code builds and verifies -> you approve the commit -> upload changed docs to the project again.
