# Branding: colours and logo

Current identity: **Brick, Sky, Marigold and Cream** with the **Kendra** logo (a ring in brick, sky and marigold with a person at the centre). Working name "Kendra"; the product name is MyLeadToday.
Colours and the logo are configuration, not code. One file holds each fact, and every other place reads from it.

## One source for each thing

| What | Single source | Who reads it |
|---|---|---|
| The four brand colours (seeds) and every colour token, light and dark | `frontend/src/styles/theme.css` | the whole app; `check-contrast.mjs`; the icon generator; the backend colour generator |
| Logo shapes and which variant is active | `frontend/src/config/logo.json` | `BrandMark`, the icon generator |
| Product name and wording | `frontend/src/config/brand.ts` | the app |
| Website sizes: text, buttons, spacing, where the layout changes (`--sc-site-*`) | `frontend/src/styles/theme.css` | public and log in pages |
| Shapes of the big ring on the website | `frontend/src/config/logo.json`, drawn by `components/atoms/ring.tsx` | home, about, log in and message pages |
| Colours for emails, invoice PDFs and the MFA QR code | `backend/app/services/brand_colors.py`, **generated** from `theme.css` | `mail/layout.py`, `invoices.py`, `mfa.py` |

Never type a brand hex anywhere else. Components use the semantic classes (`bg-primary`, `text-ink-muted`, `bg-nav` and so on); the backend imports `brand_colors`.

## The seeds

| Seed | Colour | Used for |
|---|---|---|
| `--sc-brand-primary` | brick `#8F3418` | main colour in light mode, logo body |
| `--sc-brand-sky` | sky `#5BB4E5` | main colour in dark mode, logo accent part |
| `--sc-brand-accent` | marigold `#F5B02E` | "needs attention" (waiting, unread, due), logo highlight part |
| `--sc-brand-base` | cream `#FBF1E6` | page background in light mode (`--sc-paper`) |

Tokens that equal a seed are written `var(--sc-brand-*)`, so changing a seed changes everything built on it.

The admin console uses the same menu colours as the business app and shows an "admin" badge next to the logo.

Layers, the same order in both themes: page behind, then the sidebar and cards in front. In light mode the sidebar is white with a soft side shadow (`--sc-nav-shadow`). In dark mode it is one step darker than the cards (`--sc-sunken`) so it does not blend with them. The first-time theme is light; "Same as device" is a choice the user can make (`lib/theme.ts`).

## Website text sizes and weights

For the public, log in and message pages. The app after log in has its own, smaller sizes. Change a size only in `theme.css` (`--sc-site-*`); components use the class, never a size of their own.

| Class | Desktop / phone | Weight | Use |
|---|---|---|---|
| `text-site-title` | 48 / 34 px | 600 | page title |
| `text-site-title-legal` | 36 / 28 px | 600 | legal and message page title |
| `text-site-title-auth` | 30 / 26 px | 600 | log in and password page title |
| `text-site-section` | 32 / 26 px | 600 | section title |
| `text-site-part` | 22 / 20 px | 600 | title inside a section or legal text |
| `text-site-name` | 18 / 17 px | 600 for titles, 500 for names | box titles, questions, row names |
| `text-site-intro` | 18 / 17 px | 400 | the line under a title |
| `text-site-body` | 16 px | 400, buttons 500 | text, buttons, inputs |
| `text-site-small` | 14 px, 15 in Nepali | 400, labels 500 | labels and notes |

- Do not use 700 (`font-bold`) on the website. If something must stand out, use its own level, not more weight.
- In a row, only the one value that matters (total, status) is 500.
- Buttons and inputs are 48 px high, buttons at least 160 px wide (full width on a phone). Every touch target is at least 44 px.
- See all of it at `/preview`.

## Change the brand colours

1. In `theme.css`, edit the four seeds. Then set the tokens that are not a plain copy of a seed (hover, soft and ink shades, stage colours, dark theme values) in section 1 (light) and section 2 (dark).
2. Run `npm run check:contrast` in `frontend/`. It fails if a text pair is under 4.5:1, a control border or focus ring is under 3:1, a seed and its token disagree, or `brand_colors.py` is out of date.
3. Run `npm run brand:backend` to regenerate `backend/app/services/brand_colors.py` (emails, invoices, QR code).
4. Update `themeColor` in `frontend/src/app/layout.tsx` if the page backgrounds changed.

Rules that go with these colours:
- Brick and error red are close. An error or delete action always has an icon and a word, never colour alone. Do not put a solid danger button beside a solid main button.
- Marigold and sky are not text colours on light backgrounds. Use the "soft" and "ink" shades.
- The active-page bar in the menu is brick in light mode (marigold is only 1.7:1 on cream) and marigold in dark mode.
- Payment and channel colours (eSewa, Khalti, WhatsApp, Messenger, Instagram) keep their own colours.

## The logo

Inside the app, `BrandMark` (`components/atoms/brand-mark.tsx`) draws the logo inline from the shapes in `frontend/src/config/logo.json`. It follows the theme (brick in light mode, white in dark mode, sky and marigold parts) and costs no extra request. The shapes are the only copy in the code; change them there.

Every other branding file is a **brand kit file, used as delivered** (nothing is generated):

| File | Used for |
|---|---|
| `frontend/src/app/favicon.ico` | browser tab (16, 32 and 48 px) |
| `frontend/src/app/icon.png` | 512 px icon |
| `frontend/src/app/apple-icon.png` | iPhone and iPad home screen |
| `frontend/src/app/opengraph-image.png` (+ `.alt.txt`) | link preview, 1200 x 630 |
| `frontend/public/brand/app-icon-1024.png` | Meta app icon, uploaded by hand |
| `backend/app/services/mail/assets/logo.png` | logo attached to every email (224 px, transparent), rendered once from `docs/brand/logo-svg/mark-colour.svg` |

The master logos, the designer's brand guide and the Android and installable-app icons that the app does not use yet are in `docs/brand/` (see its README).

To change the logo, replace these files with the new designer files and update `logo.json` and `docs/brand/`. Next.js adds the page tags itself for the files in `src/app/`, so do not paste tags into the layout.

## By hand, outside the app

- **Meta app icon** (developers.facebook.com, Settings, Basic): upload `public/brand/app-icon-1024.png`. It is not updated automatically. Do not change it while a Meta app review is running.
- Facebook page, Instagram and WhatsApp profile pictures, and the email signature: use the files in `docs/brand/` (MyLeadToday's own accounts only, never a seller's).
- WhatsApp and Facebook keep a copy of link previews. Refresh one with Meta's Sharing Debugger.
