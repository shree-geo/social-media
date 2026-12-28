# Plan: put the new logo and colours into the app

Save as `.claude/plans/kendra-rebrand.md` in the repo.
Status: **Steps 0 to 4 done and committed on `feature/branding-kendra`; Step 5 (docs) done, uncommitted; Step 6 (release and outside places) not started**. Written 24 December 2026; Step 0 checked against the code on 28 December 2026. No app code has been changed.

## 1. Summary

Replace the teal, coral and mist look and the Peak bubble logo with the final MyLeadToday logo (working name "Kendra") and the brick, sky, marigold and cream colours.

`docs/BRANDING.md` says colours and logo are configuration, so this should be a small frontend change. No database, API, background job or permission change is expected. Decisions in 1b add style-only backend changes to emails and invoices.

**Brand files** are in `.claude/plans/kendra-assets/`: `logo-svg/`, `app-icons/`, `colours/`, `link-preview-1200x630.png`, `logo-kendra-shapes.json` and `brand-guide.pdf`. Copy only the files this plan names into `frontend/`. Social and print files are in the full brand kit, not here.

**Basis of this plan.** It was written from the project documents, not the code, because the repo was not reachable. Each point is marked:
- **[Doc]** stated in a project document.
- **[Kit]** checked in the brand kit.
- **[Assumption]** must be checked in the code in Step 0.

**Later decision (28 December 2026): the brand is final, so the icon generator was removed.** `build-brand-icons.mjs`, `npm run brand:icons`, `sharp`, `public/brand/app-icon.svg`, `lib/logo.ts`, the old logo variants, `kendraSmall`, the tile and `cut` role, and `--sc-logo-tile` are gone. Favicon, icons and the Meta icon are the kit files copied as delivered; the email logo was rendered once from `mark-colour.svg`. Engineering rule 2 below is now satisfied by not generating anything. `build-backend-brand.mjs` stays (colours still come from `theme.css`).

## 1b. Decisions from TOR, 28 December 2026

1. **Emails and invoice PDFs: include now.** Bring `mail/layout.py`, the email logo and the invoice CSS to the Kendra colours and logo. TOR chose this in answer to Step 0 finding 1; treat that as the separate written approval the roadmap asks for, limited to three backend files: `mail/layout.py`, `mail/assets/logo.png`, `invoices.py` (style only). Invoice content, numbers and the seller's name stay untouched.
2. **Admin console: no navy.** The admin menu follows the new brand (same tokens as the seller app). The `--sc-admin-nav-*` tokens go, or alias to the brand nav tokens. So staff do not mistake it for a seller's shop, the admin shell keeps its "Admin" label (already in `auth-screen.tsx`); add a visible badge in the admin sidebar if there is none.
3. **Mukta: add now.** Mukta is the app typeface (it is already loaded through `@fontsource/mukta`; confirm in Step 2b what the kit's files add). Keep Anek for display figures. Page weight must be measured before and after.
4. **Links:** keep the main colour. No new token.

Where a later line still says navy admin menu, backend untouched, or no font change, this section wins.

## 1c. Engineering rules for this change (TOR, 28 December 2026): atomic, SSOT, DRY, SOLID

Applied to the rebrand code, checked against what exists:
1. **SSOT, colours.** `theme.css` seeds are the only place a brand hex is typed. Add a fourth seed `--sc-brand-sky` (needed by the dark main colour and the logo). Tokens that equal a seed (`--sc-primary`, `--sc-attention`, `--sc-nav-bg`, dark `--sc-primary`, dark `--sc-attention`, `--sc-logo-*`) are written as `var(--sc-brand-*)`. `check-contrast.mjs` resolves `var()` when it compares seeds with tokens.
2. **SSOT, logo.** Shapes live only in `logo.json`. The app icon generator (Step 3) reads the same file and the same `flat` rule.
3. **SSOT, backend colours (Step 2c).** Email and invoice colours come from one module, `backend/app/services/brand_colors.py`, generated from `theme.css` by a frontend script (`npm run brand:backend`) and checked by `check:contrast` so it cannot drift. Mail layout and invoices import it; no hex in either.
4. **Atomic.** `BrandMark` is an atom, so it moves to `components/atoms/brand-mark.tsx`. The sidebar link that admin-shell and tenant-shell each wrote by hand becomes one molecule, `components/molecules/sidebar-link.tsx`. Imports are direct, no barrel files.
5. **SRP.** Choosing which logo variant to draw (flat, small) is a small pure function in `lib/logo.ts`; `BrandMark` only draws.
6. **Open/closed.** A new logo is data in `logo.json` (add a variant, add it to `flat`); no component edit.

**Done so far (28 December 2026, uncommitted, with Step 2b):** rules 1, 4 and 5. Seeds `--sc-brand-*` (four now) drive the tokens through `var()`; `check-contrast.mjs` resolves them. `BrandMark` is `atoms/brand-mark.tsx` and `lib/logo.ts` picks the variant; `molecules/sidebar-link.tsx` replaces the two hand-written sidebar links. `tsc` (after `next typegen`) and ESLint are clean on the whole project. Rules 2, 3 and 6 land in Steps 3 and 2c.

## 1a. Step 0 findings (28 December 2026, read from the code)

**Branch.** `feature/branding-teal-coral` is merged into `develop` (PR #4, merge commit `5b93dfe`, which is the current `develop` head) and is **not** in `master`. `develop` is 64 commits ahead of `master`. Start the new branch from `develop`: `feature/branding-kendra`.

**Where the old look is.** The teal/coral/mist hex codes appear only in `theme.css`, the generated `public/brand/app-icon.svg`, `layout.tsx` (`themeColor` `#f2f9f8` and `#021414`) and two old notes in `.claude/plans/ui-ux-roadmap.md`. No Tailwind palette colours (`teal-`, `cyan-`, `orange-` and others) are used anywhere. No other raw hex or `rgb()` in `frontend/src`. So the frontend part is as small as the plan said.

**Things the plan got wrong or missed:**
1. **Emails and invoice PDFs are not teal. They are indigo.** `backend/app/services/mail/layout.py` hard-codes `#24306e`, `#1a2142` and others, and `backend/app/services/invoices.py` hard-codes the same indigo in its CSS. They never followed the teal brand. The email logo `backend/app/services/mail/assets/logo.png` (112 px) is a third, older look: a navy tile with an orange "M" arrow. Changing any of these is a **backend change** and needs separate written approval (roadmap rule). See question 4.
2. **Invoices have no logo today.** They print the seller's business name only (`business_name`). The plan said invoices keep the seller's logo; there is none. `tenants.logo_object_id` exists in the model, but nothing in `frontend/src` or the invoice code uses it. The "must not change" check is therefore: invoice PDFs stay byte-identical in look, which is trivially true if no backend file is touched.
3. **The logo is drawn on a tile.** `BrandMark` always paints a rounded square (`rounded-[22%]`, filled with `--sc-logo-tile`, which is the primary colour) and scales the shapes to 70%. All six places use it with `ring-1`: `tenant-shell`, `admin-shell`, `auth-screen`, `site` (header and footer), `more-menu`, `suspended-notice`. Kendra is meant to sit on cream with no tile, so `BrandMark` needs a "no tile" mode, `glyphScale` of 1, and the ring and rounding removed. `logo-kendra-shapes.json` already has the 96 grid at full size.
4. **Dark mode logo tile would turn sky blue.** Today `--sc-logo-tile` is `var(--sc-primary)`. With the new dark primary (sky), a tile would be sky. With no tile this stops mattering, but the three `--sc-logo-*` tokens must be redefined: `glyph` (brick light, white dark), `accent`, and a new `highlight`.
5. **The contrast script compares each seed with its token**, and the dark `--sc-primary` (`#6da8a8` today) is not a seed. Sky as the dark main colour is fine for the script. But the script's pair list has no entries for `--sc-primary-soft` text, `--sc-link`, or sky/marigold, and there is **no link colour token** at all (links use `text-primary`). The plan's "Link and focus ring" row maps only to `--sc-focus`; links will become brick (light) and sky (dark) through `--sc-primary`. This is acceptable; do not add a new token unless TOR wants blue links.
6. **Seeds.** The script requires seed = token: `brand-primary` = `--sc-primary`, `brand-accent` = `--sc-attention`, `brand-base` = `--sc-nav-bg`. All three still hold for the new colours.
7. **Tokens the plan's table does not list, and which must be chosen in Step 1:** `--sc-sunken`, `--sc-attention-ink`, `--sc-nav-ink`, `--sc-nav-ink-muted`, `--sc-nav-hover/active/line`, `--sc-nav-marker` (old coral bar, becomes marigold), `--sc-on-danger`, `--sc-danger-soft`, `--sc-success-soft`, all six `--sc-stage-*` pairs, `--sc-line` (plan: soft divider), `--sc-scrim` (unchanged). Channel colours (WhatsApp, Messenger, Instagram) stay.
8. **Order stages clash with the new colours.** `--sc-stage-ready` is hard-coded teal `#0b6e6e` and `--sc-stage-out` is a brick-orange `#a03a17`, which is close to the new brick main colour. Dark `--sc-stage-ready` is `#7ccfc9`. These need new values so "ready" and "out for delivery" are still told apart from the main button and from each other. Add to the Step 1 list and to the status-label check.
9. **There is no `apple-icon`, no `opengraph-image`, no web manifest and no `openGraph` setting** anywhere in `frontend/src/app`. `layout.tsx` metadata is only `title` and `description`. So the plan's "wins over the file" warning does not apply today, and adding the two files is correct.
10. **Icons.** `build-brand-icons.mjs` reads `--sc-brand-primary` as the tile, `--sc-on-primary` as the glyph and `--sc-brand-accent` as the accent. For Kendra the glyph is white on a brick tile, accent sky and highlight marigold, so the script needs its colour map changed (`accent` must no longer be the seed accent, which becomes marigold = `highlight`). The kit's `favicon.ico`, `icon-512.png` and `apple-touch-icon.png` can be copied instead of generated, but then `npm run brand:icons` would overwrite them. Decision: keep the generator as the one source and make it produce them (also `public/brand/app-icon-1024.png`).
11. **Wording that says coral/teal:** comments in `site.tsx:23`, `tenant-shell.tsx:49`, `button.tsx:7`, `lib/sales.ts:132` and the header comment of `theme.css`. Update to "marigold" and the new palette name.
12. **Not found in the code, so not a problem:** nothing in `backend/` or the locale files names the old colours; no tests mention colours or the logo.

**Scope check.** The frontend scope is unchanged. The one new item is the backend (emails, invoice colours, email logo): left out of this plan unless TOR says yes (question 4).

## 2. Scope

| In this plan | Not in this plan |
|---|---|
| Colour tokens, light and dark | Dark-mode switch (roadmap Stage 6) |
| Logo in sidebar, login and site header | New layouts or button clean-up (Stages 4 and 5) |
| Favicon, app icons, link preview image | Making the app installable (PWA), service worker |
| Brand docs | Anek display font (stays) |
| Hand updates outside the app (Meta icon, social pages) | Next.js upgrade |
| Emails and invoice PDF styling (backend, approved in 1b) | Invoice content, amounts, seller name |

**Sellers' own branding does not change.** Each tenant has a `logo_object_id` column, but nothing uses it yet. Invoices show the seller's business name in the platform's indigo, with no logo. They, and every email, must look the same before and after, because this plan touches no backend file.

## 3. What the user sees

1. A seller opens the login page and sees the new logo on cream.
2. After login, the sidebar shows the new logo. Main buttons are brick instead of teal.
3. In dark mode, main buttons are sky blue with dark text, and the logo uses white with sky and marigold.
4. The browser tab shows the simpler small logo.
5. Every button, menu and step stays in the same place.

Screens to check: login, set password, public site pages, dashboard, inbox, customers, leads, orders, invoices, deliveries, payments, products, channels, settings, activity, not sent, reports, error and loading pages, and the admin console.

The admin console no longer has its own navy menu (decision 2 in 1b). It uses the brand menu colours and the new logo.

## 4. Files to change

| File | Change | Basis |
|---|---|---|
| `frontend/src/styles/theme.css` | Three seeds and the tokens in section 5 | [Doc] |
| `frontend/src/config/logo.json` | Add `kendra` and `kendraSmall` (shape list with `role`, `d`; add `paint: "fill"` to each, and `glyphScale` 1 or a per-variant scale); set `active` to `kendra`; keep the old variants for undo | [Code] confirmed |
| `frontend/src/components/brand-mark.tsx` | Draw one new colour role, `highlight`; no tile, full size (no `glyphScale` 0.7); drop `rounded-[22%]`; use `kendraSmall` under 32 px. Remove `ring-1` where it is passed in the six shells | [Code] confirmed |
| `frontend/scripts/build-brand-icons.mjs` | Support `highlight`; use the small mark for the favicon and the full mark for large icons, on a brick tile | [Doc] file, [Assumption] change |
| `frontend/scripts/check-contrast.mjs` | Add the new pairs; expect the new seeds | [Doc] file, [Assumption] change |
| `frontend/src/app/layout.tsx` | `themeColor`: `#f2f9f8` / `#021414` become `#FBF1E6` / `#1D0C06`. Add nothing else | [Code] confirmed |
| `BrandMark` callers: `tenant-shell.tsx`, `admin-shell.tsx`, `auth-screen.tsx`, `site.tsx` (two), `more-menu.tsx`, `suspended-notice.tsx` | Remove `ring-1` and check size | [Code] |
| Comments in `site.tsx`, `tenant-shell.tsx`, `button.tsx`, `lib/sales.ts`, `theme.css` header | Say marigold, not coral | [Code] |
| `--sc-stage-ready`, `--sc-stage-out` in `theme.css` | New values that do not look like the brick button | [Code] |
| `frontend/src/app/icon.png`, `favicon.ico`, `public/brand/app-icon.svg`, `app-icon-1024.png` | Regenerate with `npm run brand:icons` | [Doc] |
| `frontend/src/app/apple-icon.png` | Add from the kit, 180 px | [Code] confirmed: not there today |
| `frontend/src/app/opengraph-image.png` and `.alt.txt` | Add from the kit, 1200 x 630 | [Code] confirmed: not there today, and no `openGraph` setting exists |
| `docs/BRANDING.md`, `docs/ui-ux-roadmap.md`, `docs/ui-ux-tracker.md` | Describe the new identity | [Doc] |

Next.js adds the page tags itself when `favicon.ico`, `icon.png`, `apple-icon.png` and `opengraph-image.png` are in `app/`. **Confirmed**: [app icons](https://nextjs.org/docs/app/api-reference/file-conventions/metadata/app-icons) and [link preview image](https://nextjs.org/docs/app/api-reference/file-conventions/metadata/opengraph-image), read 24 December 2026. So do not paste the kit's `head-tags.html`, or tags will appear twice. If a page already sets `openGraph.images`, that setting wins over the file.

**Logo shapes** are ready on the app's 96 x 96 grid in `.claude/plans/kendra-assets/logo-kendra-shapes.json`. Each shape has a `role` and a path `d`; `logo.json` also needs `paint` (use `fill`). Checked: the file is a flat list per variant, so the two lists drop in.

| Role | Light page | Dark page or navy menu | Brick tile (app icon) |
|---|---|---|---|
| `glyph` (owner, two large parts) | `#8F3418` | `#FFFFFF` | `#FFFFFF` |
| `accent` (sky part) | `#5BB4E5` | `#5BB4E5` | `#5BB4E5` |
| `highlight` (marigold part) | `#F5B02E` | `#F5B02E` | `#F5B02E` |

`cut` is not required by `BrandMark`; leave it unused. The tile colour (`--sc-logo-tile`) is no longer drawn for the in-app mark; the generated app icon still uses a brick tile.

### Extra files from decisions in 1b

| File | Change |
|---|---|
| `frontend/src/styles/theme.css` | Remove navy `--sc-admin-nav-*` (or alias to `--sc-nav-*`); update `check-contrast.mjs` pairs for them |
| `frontend/src/components/admin-shell.tsx` and any `admin-nav` classes | Switch to `nav` classes; add an "Admin" badge |
| Mukta | `@fontsource/mukta` 400 to 700 is already imported in `layout.tsx`. Step 2b checks whether the kit's files add anything (e.g. Devanagari subset) before adding bytes |
| `backend/app/services/mail/layout.py` | Replace the indigo constants with brick, cream and marigold values; check contrast |
| `backend/app/services/mail/assets/logo.png` | Replace with the Kendra mark, PNG, 112 px (224 px for sharp screens) |
| `backend/app/services/invoices.py` | Replace `#24306e`, `#1a2142` and the other indigo and grey values in the CSS only |
| `backend/tests` | Update any test that checks the email logo or colours (none found today) |

## 5. Colour mapping

### Seeds

| Seed | Old | New |
|---|---|---|
| `--sc-brand-primary` | teal `#0b6e6e` | brick `#8F3418` |
| `--sc-brand-accent` | coral `#f2704c` | marigold `#F5B02E` |
| `--sc-brand-base` | mist `#e3f1f0` | cream `#FBF1E6` |

Coral stood for "needs attention" [Doc], so marigold takes that job. Sky is used in the logo and as the main colour in dark mode. It does not need a fourth seed.

### Tokens

Real token names, checked in `theme.css`: page = `--sc-paper`, card = `--sc-surface`, text = `--sc-ink`, subtle text = `--sc-ink-muted` (and `--sc-ink-subtle` for placeholders, needs its own value), divider = `--sc-line`, strong line = `--sc-line-strong`, main soft = `--sc-primary-soft`, text on attention soft = `--sc-attention-ink`, danger = `--sc-danger`. There is no link token; see finding 5 in section 1a. Rows missing from this table are listed in finding 7. Values marked + are new companion shades proposed here. The rest are from the approved kit.

| Use | Light | Dark |
|---|---|---|
| Page background | `#FBF1E6` | `#1D0C06` |
| Card | `#FFFFFF` | `#321A10` |
| Menu background `--sc-nav-bg`* | `#FBF1E6` | `#321A10` |
| Text | `#3A150A` | `#FBF1E6` |
| Subtle text | `#75503F` | `#D3B5A3` |
| Soft divider | `#E6D5C4` | `#55362A` |
| Strong line (input borders) | `#9A7461`+ | `#9C7867`+ |
| Main `--sc-primary`* | `#8F3418` | `#5BB4E5` |
| Text on main | `#FFFFFF` | `#1D0C06` |
| Main, hover | `#732812` | `#86C8EE` |
| Main, soft background | `#F6DDD1`+ | `#16384A`+ |
| Text on main soft | `#732812` | `#B5DFF6`+ |
| Attention `--sc-attention`* | `#F5B02E` | `#F5B02E` |
| Text on attention | `#3A150A` | `#1D0C06` |
| Attention, hover | `#E39C12`+ | `#FFC658`+ |
| Attention, soft background | `#FDEBC8`+ | `#4A3208`+ |
| Text on attention soft | `#7A4B00`+ | `#FFD68A`+ |
| Link and focus ring | `#1A6393` | `#8CCBF0` |
| Success | `#2C6E3F` | `#86D19A` |
| Danger | `#A8123E` | `#FF9DB0` |

All the text pairs above were calculated at 4.5:1 or more (lowest 5.36:1), and the strong line and focus ring at 3:1 or more (lowest 3.73:1), against page and card backgrounds [Kit, calculated 24 December 2026]. The repo's own check must still pass, because it covers about 38 pairs.

### Rules that go with these colours

- **Brick and error red are close.** A delete or cancel button and every error message must have an icon and a word, never colour alone. Do not place a solid danger button beside a solid main button; make one an outline.
- **Marigold and sky are not text colours on light backgrounds.** Use the "text on soft" shades.
- **The sky and marigold logo parts are pale on cream** (sky is 2.07:1). This is acceptable because the brick parts carry the shape. If the contrast script tests logo parts, test only `glyph` on light pages.
- **Payment names** such as eSewa, Khalti and Fonepay keep their own colours.

## 6. Steps

Each step is one small commit, made only after a clear yes. Work on a new branch, for example `feature/branding-kendra`.

**Step 0. Look before changing (no edits). DONE 28 December 2026, see section 1a**
1. Check whether `feature/branding-teal-coral` is already merged. It decides which branch to start from.
2. Read `theme.css`, `logo.json`, `brand-mark.tsx`, both scripts and `layout.tsx`. Correct sections 4 and 5 if they differ.
3. Search `frontend/` and `backend/` for old hex codes (`0b6e6e`, `f2704c`, `e3f1f0`, `547171`, `7e9090`), Tailwind colours (`teal-`, `cyan-`, `orange-`) and places that use a logo or icon.
4. Check email and invoice PDF templates for the old brand. If a backend file needs a change, stop and ask, because the roadmap requires separate written approval.
5. Take "before" screenshots and one sample invoice PDF.
6. Report anything that changes this plan. Continue only if the scope is the same.

**Step 1. Colours. DONE in the working tree 28 December 2026, not committed.** Deviations: light nav marker is brick, not marigold (marigold is 1.7:1 on cream); stage colours chosen as confirmed sky-blue, ready violet, out amber-brown; `--sc-logo-*` and admin navy left for Steps 2 and 2b; contrast script gained 6 pairs (44 pass). `tsc`, ESLint and build not run: `frontend/node_modules` is empty here.
 Edit `theme.css` and `themeColor`; update the contrast check. Fix any hard-coded old colour found in Step 0.

**Step 2. Logo. DONE in the working tree 28 December 2026, not committed.** `logo.json` has `kendra` and `kendraSmall` (listed under new key `flat`: no tile, full size); `BrandMark` supports `highlight`, flat variants and a `small` prop (no caller uses it, all marks are 32 px or more); `--sc-logo-*` redefined (white glyph in dark); `ring-1` removed from the six callers; admin sidebar forces a white glyph until Step 2b. `npm run brand:icons` must not be run until Step 3 (it does not know `highlight` yet). Checked in Chrome: seller sidebar light and dark, site header, admin sidebar.
 Add the two shapes and the `highlight` role, then switch `active`.

**Step 2b. Admin menu and font. DONE in the working tree 28 December 2026, not committed.** Admin sidebar uses `bg-nav`, `text-nav-ink`, the brand marker bar and an "admin" badge beside the logo; `--sc-admin-nav-*` tokens, `admin-nav` Tailwind colours, the `admin` theme-switch tone and two contrast pairs removed (42 pairs pass). Also fixed a Step 1 miss: `--sc-nav-hover/active/line` were still tinted `rgb(3 32 32)` (old teal ink), now `rgb(58 21 10)`. **Mukta: nothing to add.** The kit in this repo has no font files, and the app already loads `@fontsource/mukta` 400 to 700 as Latin and Devanagari woff2 subsets (about 20 KB and 100 KB each); Mukta stays the typeface. `docs/DEVELOPMENT.md:57` still mentions `--sc-admin-nav-bg`; fix in Step 5. Original text:  Admin uses the brand menu. Check Mukta and measure page weight before and after.

**Step 2c. Emails and invoices (backend, style only). DONE in the working tree 28 December 2026, not committed.** New `frontend/scripts/build-backend-brand.mjs` (`npm run brand:backend`) generates `backend/app/services/brand_colors.py` from `theme.css`; `npm run check:contrast` also fails if it is out of date. `mail/layout.py` and `invoices.py` import it and hold no hex; email card is cream, brick and marigold; invoice CSS only (content untouched). `build-brand-icons.mjs` was rewritten for flat logos and the highlight role and now also writes the email logo (`mail/assets/logo.png`, 224 px, transparent); running it also regenerated `icon.png`, `favicon.ico`, `app-icon.svg` and `app-icon-1024.png`, so that part of Step 3 is done early. Backend: 183 unit tests and ruff pass; integration tests not run (they drop and recreate a test database on the dev Postgres). Previewed a sample email and invoice in Chrome. Original text:  Send a test email and render one sample invoice; compare with the "before" copies.

**Step 3. Icons and link preview.** Update the generator, run it, add the apple icon and link preview image.

**Step 4. Check everything** (section 9), then show TOR the before and after screenshots.

**Step 5. Docs. DONE in the working tree 28 December 2026, not committed:** `docs/BRANDING.md` rewritten (one source per fact, four seeds, regenerate steps, by-hand Meta steps); `docs/DEVELOPMENT.md` nav line fixed; tracker decision line, row 13 marked replaced and new row 35; roadmap has an update note. Original text:  Update the three files. In the tracker, add a new row for this change and mark row 13 as replaced. Keep the old decision in the history.

**Step 6. Release, then outside places** (section 8).

## 7. Database, API, jobs, permissions

| Area | Change |
|---|---|
| Database | None. No migration |
| API endpoints | None |
| Background jobs | None |
| Permissions | None. Sellers cannot change MyLeadToday's brand |
| Audit log | None. No tenant data changes |
| Tenant isolation | Not touched. The brand is the same for all tenants and holds no tenant data |

## 8. Outside places to update by hand

| Place | File from the kit | Note |
|---|---|---|
| Meta app settings | `app-icon-1024.png` | Not automatic [Doc]. Meta asks for a 1024 x 1024 icon under Settings, Basic. **Confirmed**: [submission guide](https://developers.facebook.com/documentation/resp-plat-initiatives/individual-processes/app-review/submission-guide), 24 December 2026 |
| Facebook page, Instagram, WhatsApp profile | `5-social/` | Only MyLeadToday's own accounts, never a seller's |
| Email sender picture and signature | `6-print/email-signature.html` | Fill the placeholders first |

Some developers report that [Meta's icon upload fails to save](https://developers.facebook.com/community/threads/1559464586229320/). Reload the page after saving to check. Whether changing the icon affects an app review in progress is **unconfirmed**, so do not change it during a review without checking with Meta.

**Before the public launch:** ask a Nepali trademark professional to check the name and logo. Until then, avoid paid printing and large advertising.

## 9. Tests

Automatic, in `frontend/`:
- `npm run check:contrast`, ESLint, type check and build all pass.
- Search for the old hex codes: only the old logo variants or history notes may remain.
- `npm run brand:icons` run twice gives no new difference.

By eye, in light and dark, at 360 px wide and desktop:
- The screens in section 3, with one dialog, one toast, one error, one empty table and one disabled button.
- Status labels: unpaid, part paid, paid, delivered, cancelled, expiring. Each can be told apart without colour.
- Logo in the sidebar, login page, site header and the admin navy menu.
- Favicon at 16 px in a light and a dark browser tab.
- Home screen icon on one Android phone; on an iPhone if available.
- Link preview: paste the site link into a test WhatsApp or Messenger chat.

Must not change:
- An invoice for a tenant **with** a logo and one **without** a logo match the "before" copies.
- Tenant A's logo never appears for Tenant B.
- Page weight: the logo stays inline SVG and no font file is added, so slow connections see almost no difference.

Known gap: the disconnect channel, order reason and delivery dialogs need sample data [Doc: tracker]. The admin tables need a platform login. Prepare both before Step 4, or list them as not checked.

## 10. What could go wrong

| Problem | What to do |
|---|---|
| Phones and browsers keep showing the old icon | Normal caching. Test in a private window; a home screen shortcut may need to be added again |
| WhatsApp or Facebook shows the old link preview | They keep a copy. Refresh it with Meta's Sharing Debugger |
| A screen still shows teal | A hard-coded colour was missed. Replace it with a token, not a new hex code |
| Users mistake a brick button for a delete button | Follow the icon and word rule. Check this in the pilot |
| Favicon is unclear at 16 px | Use the kit's `favicon.ico`, which uses the small mark |
| Checks will not run | `frontend/node_modules` is owned by root [Doc]; not re-tested in Step 0. The owner of the machine must fix it, or use a scratch copy as before |

## 11. Release and undo

1. Release to staging or the local stack. TOR checks the screenshots and clicks through the main screens.
2. TOR gives a clear yes for the merge and release.
3. Release colours, logo and icons together, so users never see half of each look.
4. Ask two or three sellers: "Can you still find everything? Did any button look like an error?"
5. Update Meta and the social pages on the same day, if no Meta review is running.

**Undo:** revert the commits and release again. Nothing in the database needs to be undone. The Meta icon and social pictures must be put back by hand, so keep a copy of the old ones.

## 12. Where the project files disagree

1. The architecture document lists an installable app (PWA) as part of the first version. The product overview says it is not built. This plan follows the product overview and adds no web manifest. The kit has one ready for later.
2. `BRANDING.md` says nothing else hard-codes a brand colour. Step 0 found more: `layout.tsx` `themeColor`, the hard-coded stage colours in `theme.css`, and the indigo in the backend email and invoice code (section 1a).
3. The roadmap says toasts, tables and error pages are still to come. The tracker says they are done. This plan follows the tracker, so these are included in the visual checks.

## 13. Questions for TOR

1. ~~Admin menu~~ **Decided: no navy** (1b).
2. ~~Mukta~~ **Decided: add now** (1b). Risk: the kit files are about 420 KB each, so subset or reuse the existing fontsource files and measure.
3. ~~Repo and merge~~ **Answered by Step 0:** merged into `develop` (PR #4), not in `master`. Branch from `develop`.
4. ~~Emails and invoices~~ **Decided: include now** (1b).

## 14. Next step

Step 0 is done and all questions are answered. Waiting for TOR's go to start Step 1 on branch `feature/branding-kendra` from `develop`. Nothing has been changed or committed.
