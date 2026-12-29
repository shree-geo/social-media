# Public and log in pages: how to change them

Home, About, Contact, Privacy, Terms, Delete your data, and every log in and password page. All paths below are in `frontend/`.
Each fact is written once, so one change shows everywhere.

## Change something

| What | Where |
|---|---|
| A word or sentence | `locales/en/` **and** `locales/ne/`, the same name in both: `site.json` (public pages), `auth.json` (log in pages), `titles.json` (browser tab) |
| Privacy, Terms, Delete your data | `locales/<language>/legal/`. Have a lawyer check legal changes |
| Support phone and email | Admin console, Settings. No code change |
| Office address, opening hours, blanks in the legal texts | `src/config/site.ts`. A row is hidden, or shown as `[BLANK]` in a legal text, while its value is `null` |
| Product name, company name, privacy email | `src/config/brand.ts` |
| A colour, text size or spacing | `src/styles/theme.css`. See `docs/BRANDING.md` |
| A question on the home page | `ask_q…` and `ask_a…` in `site.json`. For a new one, also add its number in `src/app/(site)/_components/questions.tsx` |
| An error message on a log in page | The text in `auth.json`. Which server code gives which text: `src/lib/auth-errors.ts` |
| Switch the contact or deletion form off or on | `src/config/features.ts`. While one is off, the page shows how to call or write instead |
| A field in those forms, or its rule | `src/lib/site-forms.ts`, **and** the same rule in `backend/app/schemas/website.py` |
| How many times one person may send | `backend/app/services/website_requests.py` |
| How long we keep what people send | `KEEP_CONTACT` and `KEEP_DETAILS` in the same file, **and** the privacy policy in both languages |

## The two forms

- What people send is in the admin console, **Requests**. An alert goes to the support email in Settings; while that is empty, nobody gets one.
- What to do with a request to delete data: [`DELETE_PERSONAL_DATA.md`](DELETE_PERSONAL_DATA.md).
- These two pages may use 255.5 KB of JavaScript, the other public pages 207.5 KB.

## Add a page

1. Make a folder with `page.tsx` in `src/app/(site)/` (public) or `src/app/(auth)/` (log in).
2. Add its address to `src/config/routes.ts`, and link to it from there, never by hand.
   For a public page, also add it to the list in `src/app/sitemap.ts`.
3. Add its texts in both languages.
4. Use the ready layouts in `src/components/templates/`: `LegalPage` for long text, `AuthPage` for log in pages, `MessagePage` for one message.
5. A part used by one page stays in that page's `_components`. A part used by two goes to `src/components/`.

The rules for components are in `.claude/rules/frontend-ui-rules.md`.

## Do not change

- The addresses `/privacy`, `/terms` and `/data-deletion`: Meta's app settings point to them.
- `/reset-password`, `/set-password` and `/verify-email`: emails already sent link to them.

## Check before you commit

In `frontend/`: `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run check:contrast`, `npm run check:locales`, `npm run build`.
Then look at the page in English and Nepali, light and dark, on a phone width (320 px) and a laptop.

Before launch, `npm run check:launch` must pass. It lists the company details that are still empty.
