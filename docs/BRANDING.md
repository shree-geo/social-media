# Branding: colours and logo

Current identity: **Brick, Sky, Marigold and Cream** with the **Kendra** logo (a ring in brick, sky and marigold with a person at the centre). Working name "Kendra"; the product name is MyLeadToday.
Colours and the logo are configuration, not code. One file holds each fact, and every other place reads from it.

## One source for each thing

| What | Single source | Who reads it |
|---|---|---|
| The four brand colours (seeds) and every colour token, light and dark | `frontend/src/styles/theme.css` | the whole app; `check-contrast.mjs`; the icon generator; the backend colour generator |
| Logo shapes and which variant is active | `frontend/src/config/logo.json` | `BrandMark`, the icon generator |
| Product name and wording | `frontend/src/config/brand.ts` | the app |
| Colours for emails, invoice PDFs and the MFA QR code | `backend/app/services/brand_colors.py`, **generated** from `theme.css` | `mail/layout.py`, `invoices.py`, `mfa.py` |

Never type a brand hex anywhere else. Components use the semantic classes (`bg-primary`, `text-ink-muted`, `bg-nav` and so on); the backend imports `brand_colors`.

## The seeds

| Seed | Colour | Used for |
|---|---|---|
| `--sc-brand-primary` | brick `#8F3418` | main colour in light mode, logo body |
| `--sc-brand-sky` | sky `#5BB4E5` | main colour in dark mode, logo accent part |
| `--sc-brand-accent` | marigold `#F5B02E` | "needs attention" (waiting, unread, due), logo highlight part |
| `--sc-brand-base` | cream `#FBF1E6` | page and menu background in light mode |

Tokens that equal a seed are written `var(--sc-brand-*)`, so changing a seed changes everything built on it.

The admin console uses the same menu colours as the business app and shows an "admin" badge next to the logo.

## Change the brand colours

1. In `theme.css`, edit the four seeds. Then set the tokens that are not a plain copy of a seed (hover, soft and ink shades, stage colours, dark theme values) in section 1 (light) and section 2 (dark).
2. Run `npm run check:contrast` in `frontend/`. It fails if a text pair is under 4.5:1, a control border or focus ring is under 3:1, a seed and its token disagree, or `brand_colors.py` is out of date.
3. Run `npm run brand:backend` to regenerate `backend/app/services/brand_colors.py` (emails, invoices, QR code).
4. Run `npm run brand:icons` to regenerate the favicon, app icons and the email logo.
5. Update `themeColor` in `frontend/src/app/layout.tsx` if the page backgrounds changed.

Rules that go with these colours:
- Brick and error red are close. An error or delete action always has an icon and a word, never colour alone. Do not put a solid danger button beside a solid main button.
- Marigold and sky are not text colours on light backgrounds. Use the "soft" and "ink" shades.
- The active-page bar in the menu is brick in light mode (marigold is only 1.7:1 on cream) and marigold in dark mode.
- Payment and channel colours (eSewa, Khalti, WhatsApp, Messenger, Instagram) keep their own colours.

## Change the logo

1. Open `frontend/src/config/logo.json`. `kendra` (full) and `kendraSmall` (simpler, for tiny sizes) are the current variants; older ones (`classic`, `outline`, `soft`, `summits`, `round`, `climbing`) are kept for undo.
2. To add a logo, add a variant (shapes use a 96x96 grid; roles are `glyph`, `cut`, `accent`, `highlight`). If it has no tile, list it under `"flat"`. Set `"active"` to its name.
3. Run `npm run brand:icons`.

`BrandMark` (`components/atoms/brand-mark.tsx`) draws it inline, so it follows the theme (brick in light mode, white in dark mode) and costs no extra request. `lib/logo.ts` chooses the variant. Files are used only where an image is required: browser icons, the home-screen icon, the link preview and email.

Generated files (commit them): `public/brand/app-icon.svg`, `public/brand/app-icon-1024.png`, `src/app/icon.png`, `src/app/apple-icon.png`, `src/app/favicon.ico` (16, 32 and 48 px), and `backend/app/services/mail/assets/logo.png`.

`src/app/opengraph-image.png` (the link preview, 1200 x 630) and its `opengraph-image.alt.txt` are designed by hand and come from the brand kit; replace them when the design changes. Next.js adds the page tags itself, so do not paste tags into the layout.

## By hand, outside the app

- **Meta app icon** (developers.facebook.com, Settings, Basic): upload `public/brand/app-icon-1024.png`. It is not updated automatically. Do not change it while a Meta app review is running.
- Facebook page, Instagram and WhatsApp profile pictures, and the email signature: use the brand kit files (MyLeadToday's own accounts only, never a seller's).
- WhatsApp and Facebook keep a copy of link previews. Refresh one with Meta's Sharing Debugger.
