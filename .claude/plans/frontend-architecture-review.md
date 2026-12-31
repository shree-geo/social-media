# Frontend architecture review against the Next.js docs

Requested by the user on 2026-12-24: no barrel exports (Next.js best practice), review the frontend structure against the official guidelines and correct what is off. Sources: the docs shipped with the installed Next.js 16.4.3 (`node_modules/next/dist/docs/01-app/...`: project structure, server and client components, fetching data, images, fonts, proxy, local development / barrel files). Rule: no commit until verified and approved.

## Checked and already on track
- `src/` folder with `app/` for routing; route groups `(site)`, `(auth)`, `(tenant)`, `(platform)` and `admin/(console)` for separate layouts; private `_components` folders for page-only code. This is the documented "split project files by feature or route" strategy.
- Every `page.tsx` and `layout.tsx` is a Server Component (none has "use client"); the client boundary sits in the view components below them. 47 of 51 pages export `metadata`; `error.tsx`, `global-error.tsx`, `not-found.tsx` and `loading.tsx` exist.
- `Link` for internal navigation (no plain `<a href="/...">`), `LayoutProps` and `PageProps` types from `next typegen`, `robots.ts`, `output: "standalone"`, `poweredByHeader: false`, no `process.env` leaks, no `NEXT_PUBLIC_` secrets, ESLint uses `eslint-config-next` core-web-vitals and typescript.
- No build output is tracked in git.

## Fixed in this pass
- Removed the barrel `components/ui.tsx` (re-exported 12 modules, imported by 102 files). Every file now imports straight from `components/atoms/*`, `components/molecules/*`, `lib/cx` or `lib/channel-meta`. No `index.ts` or re-export file remains.
- Import hygiene: type-only imports now use `type`; imports in every file are grouped (packages, `@/` alias, relative) and sorted. Font CSS keeps its order before `globals.css`.
- Added `metadata` titles to the three detail pages that had none (chat, customer, order). The inbox home page inherits the "Inbox" layout title.

## Deviations that need a decision (not changed)
1. Data fetching and auth: all data is fetched in the browser with TanStack Query from "use client" views, and sign-in state is enforced by the shells (client redirects after a request). The docs recommend fetching in Server Components and gating routes early with `proxy.ts`. Moving this over means server-side fetching with forwarded session cookies (two separate cookie realms plus a CSRF header) and a proxy that redirects when the session cookie is missing. Large change; the current design works and is consistent. Options: keep as is; add only a light `proxy.ts` that redirects when the session cookie is absent (removes the flash of an empty shell); or full server-side fetching per page.
2. Images: two `<img>` tags (product photo, Facebook Page picture). The docs recommend `next/image`, which needs `images.remotePatterns` for the photo host and the Facebook CDN. Option: convert with `remotePatterns`, or keep `<img>` for user-supplied URLs.
3. Fonts: `@fontsource` packages are used instead of `next/font`. Both self-host; `next/font/google` would download at build time. Option: keep (works offline in Docker) or switch.
4. Shared components that are only used by one feature (for example `lead-sheet`, `fulfilment`, `security-panel`) sit in the global `components/` folder. They are used by more than one page today, so this is acceptable; revisit if they stop being shared.

## Convention from here on
Smallest reusable piece in `components/atoms`, combinations in `components/molecules`, page-only pieces in the page's `_components`, pure logic in `lib/`, React state logic in `hooks/`. Always import from the defining file; never add an `index.ts` or any re-export file.
