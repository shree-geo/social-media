# Website: starting point and Chrome check list

Measured in Step 3a, 28 December 2026, on the code of `bb898f3` (old look), Next.js 16.5.3. Later steps compare with this.

## Page weight (compressed, production build)

| Page | JavaScript | Limit (+15 KB) | CSS | HTML en / ne |
|---|---|---|---|---|
| `/` | 192.5 KB | 207.5 KB | 11.5 KB | 74.5 / 86.3 KB |
| `/about`, `/contact`, legal pages | 192.5 KB | 207.5 KB | 11.5 KB | 67 to 73 / 78 to 85 KB |
| `/login` and the other shop log in pages | 240.5 KB | 255.5 KB | 11.5 KB | 66 / 78 KB |
| `/admin/login` | 245.2 KB | 260.2 KB | 11.5 KB | 66.5 / 77.8 KB |

JavaScript is every script in the page's HTML, gzip, without the old-browser file. The HTML was heavy because each page carried the text of the whole app.

**Correction, Step 9:** the numbers reported for Steps 4 to 8 counted only the scripts all pages share, not each page's own part. Measured fully after Step 9: `/` 202.6 KB, `/about` 199.0 KB, `/contact` 201.2 KB, `/data-deletion` 200.3 KB. With a form switched on, its page grows by about 43 KB and passes the limit: decide that in Part B.

**After Step 3c** a public or shop log in page carries only its own text. JavaScript is the same, CSS is 11.7 KB.

| Page | HTML en / ne before | HTML en / ne after 3c |
|---|---|---|
| `/` | 74.5 / 86.3 KB | 24.0 / 26.8 KB |
| `/contact` | 67.0 / 78.2 KB | 16.0 / 18.3 KB |
| `/login` | 66.5 / 77.9 KB | 12.8 / 14.2 KB |
| `/admin/login` | 66.5 / 77.8 KB | not changed: it shares its layout with the whole admin console |

**After Step 11** (new script, reads about 6 KB higher than the Step 9 one): `/` 208.5 KB, `/about` 204.9 KB, `/contact` 207.1 KB, `/privacy` and `/terms` 204.5 KB, `/data-deletion` 206.2 KB, shop log in pages 251.6 KB, `/admin/login` 256.5 KB.

**Part B, step B6** (forms on; new limit for these two pages 255.5 KB, measured as in Step 9): `/contact` 248.7 KB, `/data-deletion` 252.1 KB. The Step 11 script does not count the form files, because they load separately; add them by hand.

## Lighthouse 13.9.1, phone setting, on the laptop (middle of 3 runs)

| Page | Performance | Accessibility | Largest content | Layout shift | Blocking time |
|---|---|---|---|---|---|
| `/` | 97 | 96 | 1.4 s | 0.079 | 120 ms |
| `/login` | 100 | 100 | 1.2 s | 0.013 | 80 ms |

Accessibility is 100 on about, contact, the legal pages, forgot, reset, set, verify and admin sign-in (one run each, English, light). On `/` it reports low contrast in the chat card, probably because it measures while the card fades in.
These are laptop numbers, without Nginx or a real network. Compare them only with numbers made the same way.

## Check list for Steps 3c and 10

Run against a production build with a fake API, in English and Nepali, at 1280 and 390 wide. All passed in Step 3a.

- **Log in:** right; empty fields; wrong password; locked; "too many tries" page from Nginx; ended session goes to `/login`.
- **Two-step:** right code, also typed with a space; wrong code; took too long goes back to the password; recovery code; Back; opening `/dashboard` before the code goes to `/login`.
- **Password:** forced change goes on to `/dashboard`; wrong current, too short, not the same; forgot; reset link and set link end at `/login`; link used meanwhile; old link; no token; confirm email, good and old.
- **Log out:** from the sidebar and from More on a phone; `/dashboard` then goes to `/login`. Paused owner sees the notice and can log out.
- **Admin:** wrong password; two-step; opening `/admin/overview` before the code goes to `/admin/login`; no two-step yet goes to `/admin/account` and stays there; forgot, set and old reset link; log out; a shop session does not open the admin.
- **Every public and log in page:** 200 (unknown address: 404), its own title, one `h1`, right `lang`, no sideways scroll at 320, 360, 390, 768, 1024, 1440.
- **Choices:** starts light; dark and Nepali stay after a reload and inside the app after log in.

## Seen today, not changed

- The "page not found" page in Nepali says `<html lang="en">`. Step 5 should fix it, with the new not found page.
- Legal pages have English titles and text in Nepali too. Step 6 replaces them.
