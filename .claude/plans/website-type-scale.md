# Website text sizes, weights and buttons

**Status, 29 December 2026:** approved. All four steps are done, and the app screens after log in were checked: they did not change.

**Goal:** calmer pages where the eye goes title, then text, then button. Public, log in and message pages only. The app after log in, page texts and colours stay as they are.

## What is wrong now
- Titles jump too far: 62, 44, 28 px. Then intro, text and labels sit almost together: 20, 18, 16 px.
- Because those three look alike, bold does the work. Titles are 700, and nearly every name, value, label, link and button is 600.
- The same kind of text differs by page: "Write to us" is 28 px, "What happens next" on the same page is 44 px.
- Buttons and inputs are 56 px high, and buttons are at least 210 px wide, even for "Log in".

## New text sizes (desktop / phone)
- Page title 48 / 34. Legal page title 36 / 28. Log in title 30 / 26.
- Section title 32 / 26. Part title 22 / 20.
- Box titles, questions and row names 18 / 17: a new level of their own, no longer shared with the intro.
- Intro 18 / 17, normal weight, muted. Text 16. Labels and notes 14, or 15 in Nepali because its letters are finer.
- This replaces the approved design's sizes and its rule "nothing smaller than 16". Text typed into a field stays 16, so iPhones do not zoom in.

## New weights
- 600: page, section, part and box titles, and the logo name. Nothing on the website uses 700.
- 500: buttons, menu links, field labels, and the one value that matters in a row (total, status).
- 400: everything else, including other names and values in the example boxes.

## Buttons and other parts
- Buttons and inputs 48 px high; buttons at least 160 px wide on desktop, still full width on a phone. Every touch target stays 44 px or more.
- Home ring about 480 px instead of 640; About and Contact ring 200 instead of 264, with a lower top band.
- Staff table bars 48 instead of 60, question rows 56 instead of 64, phone icon and picture cards smaller to match.
- Space above and below sections 64 / 48 instead of 88 / 56. Logo name 22 instead of 26.
- Both Contact headings become section titles.

## Steps (new branch `feature/website-type-scale`; I show you each step and wait for your yes before any commit)
1. Change the sizes once in `theme.css`, then the shared parts: button, fields, question row, header, footer, page top, band. Update `/preview`.
2. Home: ring, sale story, staff table, questions. The ring labels and the line to the panel are placed by hand, so this step needs the most care.
3. About, Contact, legal pages, log in and message pages. Replace the few sizes written directly in components.
4. Update `docs/BRANDING.md` and `design-spec.md` with the new sizes, so the old numbers do not come back.

## Checks
- In Chrome on 8095: every page before and after, English and Nepali, light and dark, at 320, 390, 768, 1024 and 1440 px. Nothing cut off, no sideways scrolling, and the page does not jump while loading.
- Types, lint, tests, contrast, both languages and build. Two screens after log in, to confirm the app did not change.
- Not covered: a real phone and a native Nepali reader for the 15 px labels.
