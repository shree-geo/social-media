# Next.js security upgrade (16.4.3 -> 16.5.3)

- Why: `npm audit` reports one moderate issue in `next` 16.0.0-16.4.4 (7 advisories: use-cache leaks across users, image optimizer SVG bypass, edge cookie exposure, response injection when self-hosted, fallback-shell cache poisoning). Fixed in 16.5.3 (latest).
- What changes: `next` and `eslint-config-next` pinned to 16.5.3 in `frontend/package.json`, then `package-lock.json`. No app code is meant to change.
- How: edit the two pins, run `npm install` inside the frontend container (the host node_modules is root-owned), then eslint, tsc, locale check, production build, and a browser pass (login, dashboard, public site, a Nepali page, no console errors).
- Risk: a minor version of Next with `cacheComponents`/`partialPrefetching`; the build and browser pass are the check. Rollback: `git checkout frontend/package.json frontend/package-lock.json` and reinstall.
- Side effect: the lockfile is rewritten by root in the container, so it may become root-owned on the host (`sudo chown kapil:kapil frontend/package*.json` fixes it).
- Commit only after verification and the user's yes.
