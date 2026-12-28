# Branding: colours and logo

Current identity: **Teal, Coral and Mist** with the **Classic** Peak bubble logo.
Both are configuration, not code. Nothing else in the app hard-codes a brand colour or the logo shape.

## Where things live

| What | File |
|---|---|
| Brand colours and every colour token (light and dark) | `frontend/src/styles/theme.css` |
| Logo shapes and which one is active | `frontend/src/config/logo.json` |
| Logo component (sidebar, login, site header) | `frontend/src/components/brand-mark.tsx` |
| Product name and wording | `frontend/src/config/brand.ts` |
| Icon generator and contrast check | `frontend/scripts/` |

## Change the brand colours

1. In `theme.css`, edit the three seeds (`--sc-brand-primary`, `--sc-brand-accent`, `--sc-brand-base`).
2. Update the tokens they stand for: `--sc-primary`, `--sc-attention`, `--sc-nav-bg` and their hover, soft and ink companions, in both the light block and the dark block.
3. Run `npm run check:contrast` in `frontend/`. It fails if any text pair is under 4.5:1, any control border or focus ring is under 3:1, or a seed no longer matches its token.
4. Run `npm run brand:icons` to regenerate the favicon and app icons.
5. Update `themeColor` in `frontend/src/app/layout.tsx` if the page background changed.

## Change the logo

1. Open `frontend/src/config/logo.json`. Six variants are included: `classic`, `outline`, `soft`, `summits`, `round`, `climbing`.
2. Set `"active"` to the one you want, or add a new variant (shapes use a 96x96 grid; roles are `glyph`, `cut` and `accent`).
3. Run `npm run brand:icons`.

The generated files are `public/brand/app-icon.svg`, `public/brand/app-icon-1024.png`, `src/app/icon.png` and `src/app/favicon.ico`. Commit them.

The Meta app icon (developers.facebook.com) is not updated automatically. Upload `public/brand/app-icon-1024.png` there by hand after a logo change.
