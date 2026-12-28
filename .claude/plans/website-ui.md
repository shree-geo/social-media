# Plan: put the final website, log in and message pages into the app

**Version 2, 28 December 2026. Status:** approved by TOR on 28 December 2026. Next: Step 8, after TOR's yes to Step 7.
**What changed:** version 1 was written without seeing the code. This version is corrected with the Step 0 report (branch `develop`, commit `bb898f3`, 28 December 2026). It replaces version 1.
**Changed in Step 3a (TOR, 28 December 2026):** no Playwright and no axe in the project. Vitest covers logic; pages and log in are checked by hand in Chrome with the list in `website-baseline.md`.
**Changed before Step 3c (TOR, 28 December 2026): no `/ne` addresses.** English and Nepali already work through the `locale` cookie, so Step 3b is dropped and the fallback of 4.2 is used: one root layout, today's folders, today's addresses. **Ignore every `/ne`, `[locale]`, `proxy.ts`, `routing.ts`, `navigation.ts`, `hreflang`, `global-not-found` and "phone's language" below.** The globe sets the cookie on the same address, as `LanguageSwitch` does today.
**Design:** final, approved by TOR on 28 December 2026. Pictures, text and sizes are in `.claude/plans/website-assets/`.
**Start from:** `develop`. The Kendra rebrand and the Next.js update are already done there. **Do not run `kendra-rebrand.md` again**; delete that untracked old copy.

Labels: **[Repo]** = seen in the code in Step 0. **[Doc]** = only in a project document. **Confirmed** = read in official documentation, with a link in section 17. Paths start at `frontend/src/` unless they begin with `backend/`, `frontend/`, `infra/` or `docs/`.

## 1. Short answer

- 13 designs become real pages. All in light and dark, English and Nepali, phone and desktop.
- The app already has most of the parts: public pages, log in pages, English and Nepali text, a theme switch, a button, fields and error panels [Repo]. **We extend these. We do not build a second set.**
- New are: the ring, the turning sale story, a few small parts, Nepali addresses, and automatic tests.
- Steps 0, 1 and 2 are done. Steps 3 to 11 are left. Each ends with checks, screenshots and a stop for TOR's yes.
- The Contact form and the Delete form need new backend work. That is Part B, with its own approval. Until then they stay switched off. A form that sends nothing must never go live.

## 2. Scope

| In Part A (UI, Steps 0 to 11) | In Part B (own approval) | Not in this plan |
|---|---|---|
| Website-only sizes and a few new colours as tokens | Contact form saving and email | New page layouts inside the tenant app or the admin console |
| Reusable components in atomic layers | Delete-your-data form and status | Nepali and dark mode inside the app: already built [Repo] |
| Public pages, log in pages, message pages | A list of these requests in the admin console | Self sign-up, prices page, blog, analytics, chat widget |
| Nepali addresses (`/ne/...`) for public and log in pages | | Changes to log in, session or password rules |
| Admin sign-in pages: same new look, because they share the same code [Repo] | | A page security header (CSP), error reporting (Sentry), automatic deletion: each needs its own plan |
| First automatic tests of the frontend | | |

## 3. What the user sees

1. A shop owner opens the site on a phone. A phone set to Nepali gets the Nepali pages.
2. They read how a sale goes round the ring, then press "Talk to us" and reach Contact.
3. They change language with the globe at the top, and light or dark with the switch at the bottom. The site remembers both.
4. A new owner opens the link our team sent, chooses a password and logs in.
5. A seller presses "Log in". Email, password, two-step and password reset work as they do today, with the new look.
6. A wrong address shows "We cannot find this page" with one button. A paused owner sees whom to call.

## 4. How it is built

### 4.1 Folders

Follow the repo: `atoms/` and `molecules/` exist, page-only parts live in `_components`, and there are no barrel files [Repo]. Add only `organisms/` and `templates/`, for parts that more than one page shares.

```text
frontend/
├── locales/{en,ne}/        site.json  auth.json  (exist)   legal/  (new: privacy, terms, deletion)
└── src/
    ├── app/
    │   ├── (public)/[locale]/              # root layout: <html lang>, font, theme script, only the public text
    │   │   ├── layout.tsx  error.tsx  not-found.tsx
    │   │   ├── [...rest]/page.tsx          # unknown address -> not found, in the right language
    │   │   ├── (site)/   layout.tsx        # header + footer
    │   │   │     page.tsx  about/  contact/  privacy/  terms/  data-deletion/
    │   │   │     _components/              # HeroRing, SaleStory, StaffAccess, FeatureGrid ...
    │   │   └── (auth)/   layout.tsx
    │   │         login/  forgot-password/  reset-password/  set-password/  change-password/  verify-email/
    │   ├── (app)/                          # root layout for the rest: today's app/layout.tsx, moved
    │   │   ├── layout.tsx
    │   │   ├── <tenant folders as today>
    │   │   └── (platform)/admin/ ...       # admin sign-in stays at /admin/login
    │   ├── global-not-found.tsx  global-error.tsx  robots.ts (exists)  sitemap.ts (new)
    ├── components/
    │   ├── atoms/  molecules/              # exist: extend
    │   ├── organisms/  templates/          # new: shared website parts only
    ├── config/     brand.ts  logo.json (exist)   routes.ts  site.ts  features.ts (new)
    ├── i18n/       request.ts  namespaces.ts (exist)   routing.ts  navigation.ts (new)
    ├── lib/        theme.ts  site-contact.ts (exist)
    └── proxy.ts    new: language only
```

Next.js does not force a folder style; it says to choose one and be consistent. **Confirmed** [1]. Do not move existing files into new layers unless this plan replaces them.

### 4.2 Nepali addresses, and the first test

Today language is a `locale` cookie and works everywhere [Repo]. But both languages share one address, so a search engine only finds the English page, and a Nepali page cannot be shared as a link. Google recommends one address per language [7].

**So:** public and log in pages get `/ne/...`; English keeps today's addresses. The app and admin keep the cookie. Both use the **same** `locale` cookie, so there is one choice.

- Two root layouts: `<html lang>` is then right at build time, and visitors do not download the app's providers. **Confirmed** [2]. Moving between them loads the page once in full, only at log in and log out.
- The repo has `cacheComponents` on [Repo]. Then `[locale]` needs `generateStaticParams`, and the language must be read with `next/root-params` (Next.js 16.3 or newer; the repo has 16.5.3). **Confirmed** [3]. The next-intl maintainer names this as the proper way with `cacheComponents` [5]. Its `Link` could not be used inside a `'use cache'` block in an older version [5]: keep links outside such blocks.

**This is the riskiest part, so Step 3 tests it first with empty pages. Limit: if it does not work cleanly after one working session, stop and use the fallback:** keep one root layout and the cookie system exactly as today, with no `/ne`. All designs still work. Only the search and sharing benefit is lost.

### 4.3 The rules TOR asked for

| Principle | What it means here | How we check it |
|---|---|---|
| **Atomic** | atoms > molecules > organisms > templates > pages. A file imports only from smaller layers | ESLint `no-restricted-imports` per folder |
| **SSOT** (one source) | The table in 4.4. Every fact is written once | ESLint rule and a search in Step 11 for hex colours, addresses and plain sentences in components |
| **DRY** | One ring, one button, one field, one legal page, one message page. Used in many places through props | Review of each step's diff |
| **S** one job | Page puts parts together. Component draws. Hook holds behaviour. Service calls the API. Schema checks input | No API call inside new parts in `components/`; `lib/` keeps them |
| **O** open to add | A new legal page is one text file per language and one route. A new language is one folder and one line in `routing.ts`. A new button look is one variant | Adding does not edit shared parts |
| **L** same behaviour | Atoms accept the normal HTML props of the element they draw, so `Button` can stand wherever a `button` can | TypeScript `ComponentProps<'button'>` |
| **I** small props | A component gets only the fields it uses | Rule 7 in `frontend-ui-rules.md` |
| **D** depend on a contract | Forms receive `onSubmit`. They do not know which API is behind it. This also lets us test them without a backend | Tests pass in a fake `onSubmit` |

And one limit: **do not build for later.** If a part is used once, it stays in its page's `_components`.

### 4.4 One source for each fact

| Fact | Source | Notes |
|---|---|---|
| Colours | `styles/theme.css` [Repo] | Add only the ones marked NEW in `design/website-tokens.css` |
| Website sizes | `styles/theme.css`, new names that start with `site` | The design's text, buttons and corners are bigger than the app's. **Website-only tokens, so the app does not change** |
| Logo and ring shapes | `config/logo.json` [Repo] | Same six shapes as the design. Give each a `part` name; `BrandMark` and `Ring` both read it |
| Product name, company name, privacy email | `config/brand.ts` [Repo] | |
| Phone, WhatsApp, email | Admin setting, through `GET /api/v1/public/site` and `lib/site-contact.ts` [Repo] | WhatsApp is the same number as the phone |
| Address, opening hours | `config/site.ts` (new) | They exist nowhere today. Only these two go here |
| Public addresses | `config/routes.ts` (new) | Used by links, sitemap, `proxy.ts` and tests. `/privacy`, `/terms` and `/data-deletion` must not change: Meta holds them |
| Page text | `frontend/locales/{en,ne}/site.json` and `auth.json`, listed in `i18n/namespaces.ts` [Repo] | **Replace** the old text. No `messages/` folder and no second set. `check:locales` must pass |
| Legal text | `frontend/locales/{en,ne}/legal/` | English is written inside the pages today [Repo]. Move it out. One `LegalPage` draws all three |
| Form rules | One Zod schema per form | Used by the form, its type and its test |
| Theme | `lib/theme.ts` [Repo] | |
| What is switched on | `config/features.ts` (new) | `contactForm`, `deletionForm` |

### 4.5 Components

| Layer | Part | What to do | Runs on |
|---|---|---|---|
| Atom | Button | **Extend** `atoms/button.tsx`: add `outline`, `onBand`, `onBandOutline` and size `site` | server |
| Atom | Logo | **Use** `atoms/brand-mark.tsx` | server |
| Atom | `Ring`, `IconTile`, `SkipLink` | New | server |
| Molecule | Input, Textarea, Label, Field | **Extend** `molecules/form-fields.tsx`: size `site`, hint and error joined to the field for screen readers | server |
| Molecule | Password field | **Extend** `components/password-input.tsx` | client |
| Molecule | Form message | **Extend** `molecules/alert.tsx`: size `site`, because its text is 14px and the website's smallest is 16px | server |
| Molecule | Choice chips | **Extend** `Chip` in `atoms/button.tsx` for checkbox and radio | server |
| Molecule | Theme switch | **Extend** `molecules/theme-switch.tsx`: sun and moon look | client |
| Molecule | Language list | **Extend** `molecules/language-switch.tsx`: globe look. Not with `menu.tsx`: measured in Step 4, its library adds 23 KB to every public page, over the 15 KB limit | client |
| Molecule | `Disclosure`, `PhoneField`, `InfoRow` | New | server |
| Organism | `SiteHeader`, `SiteFooter`, `PageHero`, `TalkBand` | **Replace** `SiteHeader`, `SiteFooter`, `PageIntro`, `ContactBand` of `components/site.tsx`; then delete the old ones | server |
| Organism | `ContactDetails` | **Replace** `ContactCards` in `components/site-contact.tsx`; keep its data hook | client |
| Template | `LegalPage` | **Replace** `LegalLayout` | server |
| Template | `AuthPage` | **Replace** the look of `components/auth-screen.tsx`; used by shop and admin | server |
| Template | `MessagePage` | New, for whole-page messages: not found, error, paused. `error-panel.tsx` stays for errors **inside** the app and admin | server |
| Page part | `HeroRing`, `SaleStory` with `useSaleStory` | New, in `_components` | client |
| Page part | `StaffAccess`, `Questions`, `FeatureGrid`, `Promises`, `NextSteps`, `ContactForm`, `DeletionRequestForm` | New, in `_components` | forms client, rest server |

- `Disclosure` uses the browser's own `<details>` and `<summary>`: questions and the phone contents list work without JavaScript.
- `SaleStory` holds one number, the step. Angle, colours and panel come from it. The timer, the on-screen check and reduced motion live in `useSaleStory`, so they can be tested alone.
- Only small parts are client components. **Confirmed** as the official way to keep the download small [4].

### 4.6 English and Nepali

- `next-intl` 4.17.5 is already in the app [Repo]. Add `i18n/routing.ts`: `en` and `ne`, default `en`, `localePrefix: 'as-needed'`, and `localeCookie` with **today's name `locale`** and today's lifetime. **Confirmed** options [6].
- Order of choice: address, then cookie, then the phone's language, then English. **Confirmed** as the library's order [8]. Using the phone's language is new for these pages; today it is not used.
- Google advises not to redirect by guessed language [7]. We still do it, because a Nepali phone should see Nepali first. The globe is on every page and each page names its other language (`hreflang`), so nothing is hidden. To stop it: `localeDetection: false`.
- The globe uses the library's own `Link` with a `locale`. A plain link to `/about` would send a person with a Nepali cookie straight back to `/ne/about`.
- **At log in, save the page's language in the cookie if there is none.** Otherwise a person who logs in on `/ne/login` lands in an English app.
- `proxy.ts` is a new file with one job, language. It skips `/api`, files, `/admin` and every app address. A test compares that skip list with the real folders under `app/(app)`, so a new screen cannot be forgotten.
- **No log in guard is added to `proxy.ts`.** Today the page sends a person without a session to `/login`, and the API is the real guard [Repo]. Next.js also says the proxy is not a security check [9].
- **Send each page only its own text.** Today every page carries the text of the whole app, admin included [Repo]. In the public layout pass only the few keys that client parts need. **Confirmed** as possible [5]. Do the same for the app layout only if it is a small change; if not, note it for later.

### 4.7 Light and dark

- The switch, the early script and `data-theme` already work [Repo]. Keep them. Only the look of the switch changes.
- **The site starts in light, as the app does today, until the person presses the switch.** This differs from the Step 0 report, which suggested following the phone on public pages only. That would show a dark log in page and then a light app to the same person. One rule everywhere is simpler and changes nothing in `lib/theme.ts`.
- There is no page security header today, so nothing blocks the script [Repo]. Adding one is separate work.

### 4.8 Font

Keep the app's fonts, Mukta and Anek Devanagari through `@fontsource` [Repo]. The Nepali pictures were drawn with Mukta only, so Nepali letters may look a little different. That is fine. Check line breaks, not letter shapes. Do not add `next/font`.

### 4.9 Pages and addresses

| Page | Address (Nepali: `/ne` in front) | Notes |
|---|---|---|
| Landing, About, Contact | `/`, `/about`, `/contact` | |
| Privacy, Terms, Delete your data | `/privacy`, `/terms`, `/data-deletion` | Never change these addresses |
| Log in | `/login` | Two-step and recovery code are states inside this form, not a page [Repo]. The two-step design is that state |
| Forgot, reset | `/forgot-password`, `/reset-password` | |
| Choose password | `/set-password`, `/change-password` | `/change-password` stays for older accounts and the first platform admin [Repo] |
| Confirm email | `/verify-email` | No picture. Use `AuthPage` with today's text |
| Admin sign-in | `/admin/login` and admin forgot, reset, set, change | Same template, with a small "Admin" label. Left side shows the ring without the shop sentence. No "Talk to us" and no link to `/ne`; language by cookie |
| Not found | any unknown address | Real 404 status. `global-not-found` is marked experimental but is the documented way with two root layouts [2] |
| Error | `error.tsx` | Use `retry`, which replaces `reset` for most cases. **Confirmed**, stable since 16.3 [12] |
| Paused, cancelled, not active | **no address**: drawn by `components/tenant-shell.tsx:288` [Repo] | One `MessagePage`, three texts. The design has text for paused; keep today's text for the other two |

Links already sent by email must keep working, with their token, in both languages.

## 5. Forms and existing logic

- **Log in pages:** the logic in `components/password-forms.tsx` stays. Only its look changes. If look and logic are mixed, first move the logic to a hook with no change, commit, then change the look.
- **States without a picture** (check your email, link expired, link already used, recovery code): same template, today's text.
- **Error messages:** today the page shows the backend's English sentence, also in Nepali [Repo]. Map the error **code** to our own text: `invalid_credentials`, `account_locked`, `mfa_code_invalid`, `link_invalid`. Nginx's "too many tries" has no code, so use status 429. An unknown code shows the general text. Texts are in `copy/extra-messages.json`. Never reveal whether an email has an account.
- **First password is a link**, valid once for 7 days [Repo]. The page texts now say this. "At least 10 characters" is correct in both backend and frontend [Repo].
- Keep `autocomplete` and allow paste, so password managers work.
- **Contact and Delete forms:** built and tested with a fake `onSubmit`, shown only when their switch is on. While off, Contact shows the details row and buttons to call and to write on WhatsApp; Delete shows how to ask by phone or email. When a detail is empty, its row and button are hidden.
- **`/data-deletion?code=...`** is where Meta sends people. Today the page says "received and processed" even with no code [Repo]. Show the code if there is one, and say how to ask us about it (`deletion.fromMeta` in `extra-messages.json`). Claim nothing we cannot check.

## 6. Steps

One branch from `develop`: `feature/website-ui`. **After every step: run the checks in section 9, show screenshots beside the design, stop, and wait for TOR's clear yes before commit. Push only after a separate yes.** `backend/` is not touched in Part A.

**Steps 0, 1 and 2: done.** Report delivered; Next.js is 16.5.3; Kendra rebrand is merged.

**Step 3. Foundation, with no visible change.** Three parts, each with its own yes:
- **3a. Safety net.** Add Vitest; there are no frontend tests today [Repo]. Unit tests for the API client, language, theme and today's addresses. Check **today's** log in, two-step, reset link, set password, change password, log out, admin sign-in and public addresses by hand in Chrome, and write the list down in `website-baseline.md`. Add the unit tests, `check:contrast` and `check:locales` to CI. Make one production build and note page weight and Lighthouse numbers: this is the starting point.
- **3b. Address test. Dropped by TOR, 28 December 2026: no `/ne`.** Was: two root layouts, `routing.ts`, `proxy.ts`, with empty test pages, then the real pages in their **old look**. All unit tests and the whole Chrome list from 3a must pass unchanged, in both languages. If not, use the fallback in 4.2.
- **3c. Shared base.** Tokens, `routes.ts`, `site.ts`, `features.ts`, `part` names in `logo.json`, only-needed text per page, ESLint layer rules, and `frontend-ui-rules.md` copied to `.claude/rules/`.

**Step 4. Atoms and molecules.** The table in 4.5, with one preview page that shows every state in both modes and both languages. It must return 404 in production. After extending a shared part, check that the app and admin look the same as before.

**Step 5. Header, footer and message pages.** Not found, error, paused, cancelled, not active. The other shared parts come with the first page that uses them: `LegalPage` in Step 6, `PageHero` and `TalkBand` in Step 7, `ContactDetails` in Step 9, `AuthPage` in Step 10. The header links to `#sale`, `#staff` and `#ask` on the home page; those sections arrive in Step 8.

**Step 6. Legal pages.** Text moves from the pages to `locales/`. Copy it exactly from `copy/copy.json`. This also corrects "temporary password" on the live Terms page. Delete your data shows how to ask by email or phone; its two forms come in Step 9. The blanks (date, server country, refund rule, liability limit, court district) are filled in `config/site.ts`, and `npm run check:launch` lists the empty ones.

**Step 7. About.** The new `TalkBand` also replaces the old band on the home page, so there is only one.

**Step 8. Landing.** First the still parts, then `HeroRing`, then `SaleStory` with its tests.

**Step 9. Contact and Delete pages,** with forms built and switched off.

**Step 10. Log in pages.** Log in with two-step, forgot, reset, set, change, confirm email, then the admin versions. One at a time. This is the most sensitive step: repeat all log in checks of `website-baseline.md` after each page.

**Step 11. Full check and clean-up.** Everything in section 9. Remove old components and texts that nothing uses. Update `docs/BRANDING.md`, `.claude/plans/ui-ux-roadmap.md`, `docs/ui-ux-tracker.md` if it is there, the onboarding document (it still says temporary password) and `ARCHITECTURE.md` (it claims a proxy guard, a page CSP and Sentry). Add a short `docs/PUBLIC_PAGES.md`: where to change a word, a phone number, a colour, a question, and how to add a page.

## 7. Part B: forms that send (separate approval)

Outline only. Write it as its own plan, `.claude/plans/website-forms.md`, after Step 9.

| Area | Proposal |
|---|---|
| Database | `contact_requests`: id (UUIDv7), name, phone, shop_name, email, channels, message, locale, status (`new`, `handled`), handled_by, handled_at, created_at. No `tenant_id`, because the writer has no shop yet. The tenant role `app_runtime` may only insert, never read; only the platform role reads. `deletion_requests`: a **new** table. Today the Meta code is only a line in the audit log, with no status [Repo]. The Meta callback should write to this table too, so there is one place |
| API | `POST /api/v1/public/contact-requests`; `POST /api/v1/public/deletion-requests`; `POST /api/v1/public/deletion-requests/status` (the code goes in the body, not the address, so it stays out of logs); platform list and "mark as handled" |
| Background jobs | Email to our team through the existing `email_outbox`. Daily clean-up of old contact requests |
| Permissions | Public: create only. Platform staff: read and handle. Tenants: nothing |
| Outside services | None. No captcha at first: it is heavy on weak internet and sends data to a third party |
| Safety | Rate limit per IP and per phone in Redis; hidden trap field; size limits; `Idempotency-Key`, so a second press on slow internet does not send twice; no message text in logs; audit log when staff open or handle a request |
| Code | The design shows `MLT-0147`. **A short running number can be guessed,** so anyone could look up others. Use a long random code such as `MLT-7K4F-9Q2M-X8TD`, and answer only with the status, never a name or phone |
| Deleting | The app has no tool to delete a customer's or shop's data [Repo]. Staff do it by hand, with a written procedure. The page text no longer promises a number of days. Automatic deletion (closed shops, old Meta messages) is its own plan |
| Meta | Meta needs a deletion callback or instructions address; the callback must return a status address and a code. **Confirmed** [10] |

## 8. Database, API, jobs, permissions in Part A

| Area | Change |
|---|---|
| Database, API, background jobs | None |
| Permissions, tenant isolation, audit log | Not touched. Public pages show no tenant data. Names and amounts in the examples are invented |
| Outside services | None at run time |
| New dependencies | Tests only: Vitest. Nothing new is sent to the browser. Nothing else without asking |

## 9. Checks

**After every step:** ESLint, type check, unit tests, build, `check:contrast`, `check:locales`. When a check fails, re-run only what failed while fixing it, then the whole set once at the end of the step.

**Unit tests:** `useSaleStory` (10 seconds, wraps from payment to chat, stops on press, off screen, reduced motion); form schemas; error codes map to the right text; the proxy skip list matches the folders.

**Browser checks (by hand in Chrome; CI does not run these):**
- Each page opens in both languages and both modes, right `lang`, right title, one `h1`, no console error, no sideways scroll at 320, 360, 390, 768, 1024 and 1440.
- Lighthouse accessibility finds no problem on any page.
- Language: globe keeps the same page; choice stays after closing; a Nepali phone gets `/ne`; no language given means English; switching from `/ne` to English does not bounce back; the app opens in the language of the log in page.
- Theme: starts light; choice stays; same choice inside the app after log in; no flash on a slow connection.
- Log in: right, wrong, locked, two-step, recovery code, forced password change, set-password and reset links in both languages, old link, log out, session ended, paused owner. The admin sign-in works at `/admin/login` and its two-step cannot be skipped.
- Old addresses and email links with a token still work.
- Unknown address: 404 status, right language.

**By hand:** keyboard only; TalkBack once on a low-cost Android phone; compare each page with `website-assets/screens/`; "slow 3G" in the browser.

**Speed targets, phone setting:** largest content within 2.5 s, layout shift under 0.1, response to a press under 200 ms, Lighthouse performance and accessibility 90 or more. Public pages must not send more JavaScript than the starting point of 3a plus 15 KB (compressed). For comparison, the older live build sends 193 KB on `/` and 242 KB on `/login` [Repo]. The targets of 90 and 15 KB are my proposal, not a standard.

**Accessibility points in this design (WCAG 2.2 AA):** the turning ring needs its pause button, because it moves by itself for more than 5 seconds [11]; buttons at least 44 px; error text linked to its field; examples in Roman Nepali marked `lang="ne-Latn"`; the staff table stays a real table.

## 10. What could go wrong

| Problem | What to do |
|---|---|
| Two root layouts fight with `cacheComponents` | Test 3b comes first. Fallback in 4.2 |
| Redirect loop between `/login` and `/ne/login` | Test with: no cookie, English cookie, Nepali cookie, ended session, `must_change_password` |
| An app or admin page gets caught by the language proxy | The skip-list test |
| A shared button or field change alters the app | Add variants and sizes; never change today's defaults. Compare app screens in Step 4 |
| Nepali text is longer and breaks a line or button | Checks run in both languages; buttons grow in height, text is never cut |
| Phone number is empty | Row and button are hidden; `check:launch` reports it |
| A placeholder goes live | A new `npm run check:launch` fails while a needed detail is empty or `[IN BRACKETS]` text is left. It runs before a release, not on every build |
| Claude Code "improves" the legal text | Rule in Step 6; a test compares it with the hand-over file |

## 11. Before it goes live

- [ ] `npm run check:launch` passes.
- [ ] Phone and email set in the admin console. Address and opening hours in `config/site.ts`.
- [ ] Legal blanks filled in: date, server country, refund rule, liability limit, court district.
- [ ] A Nepali lawyer has checked Privacy, Terms and Delete your data.
- [ ] Staff have a written procedure to delete data by hand, and know who does it.
- [ ] A native reader has checked the Nepali, also the new words in this version.
- [ ] Every claim on Landing, About and the legal pages is true in the app today.
- [ ] Contact form: Part B is live, or the form is off.
- [ ] Meta app settings still point to working addresses. Do not change them during a Meta review.

## 12. Release and undo

**First, before this work: the live site.** It runs an older build than `develop` [Repo].
1. Check which Next.js version is live. Versions 16.0.0 to 16.5.1 have the high-severity problems fixed on 15 December 2026 [9]. `develop` already has the fix.
2. Release today's `develop` by itself, after its own test and TOR's yes. It holds the security fix and the rebrand. Then a problem in the website work cannot be mixed up with older changes.

**Then the website:**
1. TOR clicks through every page on the laptop and on a real phone, then gives one yes for the merge and one for the release.
2. Release Step 3 first if possible, wait a day, then all visible pages together, so nobody sees half old and half new.
3. There is no error reporting service today [Repo]. For two days watch the container logs for log in failures, 404s and 500s.

**Undo:** revert the merge and release again. There is no database change. After an undo keep a redirect from `/ne/*` to the English page.

## 13. Files changed

Changed: `app/layout.tsx` (moved to `(app)`), the folders `app/(site)` and `app/(auth)` (moved under `(public)/[locale]`), `i18n/request.ts`, `styles/theme.css`, `config/logo.json`, the components named in 4.5, `locales/`, `scripts/check-contrast.mjs`, ESLint and Next.js config, CI, docs. New: the files marked new in 4.1. Not touched: `backend/`, tenant and admin screens after sign-in, invoices, Nginx.

## 14. Decisions

This plan uses these answers. TOR can change any of them when approving.

1. **Nepali addresses:** no. One address per page; the language is the `locale` cookie, as today.
2. **Admin sign-in:** same new look with a small "Admin" label.
3. **First theme:** light everywhere until the person chooses, as the app does today.
4. **Privacy promises:** softer words now; automatic deletion as its own plan.
5. **First password:** the set-your-password link, as the app does today.

## 15. Texts changed since the approved pictures

The code does not keep three promises of the first design text, and first passwords are links. English and Nepali were changed in `copy/copy.json`, and the pictures in `screens/` were made again.

| Page | Before | Now |
|---|---|---|
| Privacy | After a shop closes: 90 days, then we delete it or remove the names | Until you ask us to delete it |
| Privacy | Original copy of each Meta message: 30 days | The same as the chats |
| Terms | After closing, we keep your information for 90 days, then delete it | After closing, your information stays with us until you ask us to delete it. You can ask for a copy first |
| Delete your data | We delete your data within 30 days and tell you when it is done | Our team deletes your data and tells you when it is done |
| Log in | Use the temporary password our team sent you | Open the link we sent you and choose your password. The link works for 7 days |
| Choose password | You need this once, then the temporary one stops working | You will use it every time you log in |

## 16. Next step

Approved by TOR on 28 December 2026. Steps 3a, 3c, 4, 5, 6 and 7 are built; next is Step 8. Each step still needs a clear yes before commit and before push.

## 17. Sources, read 28 December 2026

1. [Next.js: project structure](https://nextjs.org/docs/app/getting-started/project-structure)
2. [Next.js: layouts and multiple root layouts](https://nextjs.org/docs/app/api-reference/file-conventions/layout), [global-not-found](https://nextjs.org/docs/app/api-reference/file-conventions/not-found) (marked experimental; it is the documented way to do a 404 with several root layouts)
3. [Next.js: internationalization](https://nextjs.org/docs/app/guides/internationalization), [root params](https://nextjs.org/docs/app/api-reference/functions/next-root-params) (Next.js 16.3 or newer)
4. [Next.js: server and client components](https://nextjs.org/docs/app/getting-started/server-and-client-components)
5. [next-intl: setup](https://next-intl.dev/docs/routing/setup), [with several root layouts](https://next-intl.dev/blog/nextjs-root-params), [text for client parts](https://next-intl.dev/docs/usage/configuration), [cacheComponents](https://github.com/amannn/next-intl/issues/1493), [`Link` in cached parts](https://github.com/amannn/next-intl/issues/2229)
6. [next-intl: routing options](https://next-intl.dev/docs/routing/configuration)
7. [Google Search: multilingual sites](https://developers.google.com/search/docs/specialty/international/managing-multi-regional-sites)
8. [next-intl: proxy](https://next-intl.dev/docs/routing/middleware)
9. [Next.js: December 2026 security release](https://nextjs.org/blog/december-2026-security-release)
10. [Meta: data deletion callback](https://developers.facebook.com/documentation/development/create-an-app/app-dashboard/data-deletion-callback)
11. [W3C: pause, stop, hide](https://www.w3.org/WAI/WCAG21/Understanding/pause-stop-hide.html)
12. [Next.js: error.js](https://nextjs.org/docs/app/api-reference/file-conventions/error)
