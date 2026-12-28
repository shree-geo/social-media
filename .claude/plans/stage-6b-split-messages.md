# Stage 6b: message files split by feature (plan, 2026-12-24)

Decision: option 1, folder named `locales` (plural, the common convention). One folder per language, one JSON file per feature. Nothing is committed yet; this goes in before the phase 1 commit.

## Layout
- `frontend/locales/en/<feature>.json` and `frontend/locales/ne/<feature>.json`, same file names in both.
- Today's single files become: `common.json` (Common, States, Roles), `nav.json` (Nav, Shell), `auth.json` (Auth), `dashboard.json` (Dashboard).
- A file holds one top-level namespace named after the feature, so `useTranslations("Dashboard")` and `getTranslations("Auth")` stay as they are. No component changes.

## Loading
- `src/i18n/namespaces.ts` lists the feature names once: `["common", "nav", "auth", "dashboard"]`.
- `src/i18n/request.ts` imports each listed file for the chosen language, merges them, and merges over English as before so missing Nepali shows English.
- A new feature means: one `en` file, one `ne` file, one name in the list.

## Server and client
- Server components: `getTranslations("Feature")` from `next-intl/server` (async), or `useTranslations` when not async.
- Client components: `useTranslations("Feature")` through `IntlScope`.
- Both read the same files.

## Check
- `npm run check:locales` (`scripts/check-locales.mjs`): every listed name has a file in both languages, both files have the same keys, and no file has a key twice or an empty value. Fails the command on a gap. Run beside `check:contrast` before each commit.

## Later (not now)
- Send each part of the app only the files it needs (login pages: common and auth; dashboard: common, nav, dashboard) instead of all messages. Do it when the file count grows. Calls to `t()` do not change.

## Steps and verification
- Split the two files, add the list and the loader, add the check script and the npm script.
- ESLint, tsc, production build, `check:locales`.
- Chrome: switch language on login, dashboard, More; reload; no console errors; English pages unchanged.
- Update the Stage 6 plan "as built" and the tracker. Report, then ask before committing phase 1.

## As built (2026-12-24)
- `frontend/locales/{en,ne}/{common,nav,auth,dashboard}.json` replace the two single files (deleted). Same 198 keys, same namespace names, so no component changed.
- `src/i18n/namespaces.ts` is the one list; `src/i18n/request.ts` loads each file of the chosen language, joins them, and merges over English.
- `scripts/check-locales.mjs` and `npm run check:locales`: passes (en, ne; 4 files; 198 keys). Tried on purpose with a key removed and a value emptied in a Nepali file: it reported both and exited 1; restored afterwards.
- ESLint, tsc and the production build pass. In Chrome: dashboard, login and More switch both ways, English and Nepali render, no console errors.
- Not done (as planned): sending each part of the app only its own files.
- To add a feature's text: create `locales/en/<name>.json` and `locales/ne/<name>.json` with one top-level namespace, add `<name>` to `namespaces.ts`, run `npm run check:locales`.
