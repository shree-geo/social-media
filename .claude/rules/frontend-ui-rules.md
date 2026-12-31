---
paths:
  - "frontend/src/**/*.{ts,tsx,css}"
---

# Frontend UI rules

1. **Look first, then build.** Before a new component, search `components/`, `lib/` and the `_components` folders. Extend with a prop or `children` before making a second one.
2. **Layers.** atoms > molecules > organisms > templates > pages. A file imports only from layers to its left, plus `lib`, `config` and `i18n`. `components/` never imports from `app/`. One page's `_components` never imports from another page's. No barrel files.
3. **One source.** Colours and sizes: `styles/theme.css`. Logo and ring shapes: `config/logo.json`. Product name: `config/brand.ts`. Public addresses: `config/routes.ts`. Phone and email: `lib/site-contact.ts` (admin setting). Address and hours: `config/site.ts`. Text: `frontend/locales/`, in English and Nepali. Form rules: one Zod schema per form.
4. **Never write in a component:** a hex colour, a public URL, a phone number, or a sentence the user reads.
5. **Server first.** Add `'use client'` only to the smallest part that needs state, an effect or a browser API. Pass translated text to it as props.
6. **One job each.** A component draws. A hook holds behaviour. `lib/` calls the API. A page only puts parts together and sets metadata.
7. **Small props.** Pass the fields a component uses, not whole objects. Past about 8 props or 3 yes/no props, split it or use `children`.
8. **Do not build for later.** Share a component when a second place really needs it.
9. **Everyone can use it.** Real `button`, `a`, `label`, `table`. Visible focus. Touch targets 44 px or more. Works at 320 px, by keyboard, with reduced motion, in light and dark, in English and Nepali.
10. **Security.** Hiding something in the UI is never the permission check; the API decides. No tokens in browser storage. No `dangerouslySetInnerHTML` except the one theme script, which holds no user data.
