# How to run the website plan on your laptop

Version 2, for plan version 2. Steps 0, 1 and 2 are done, so you begin at Step 3.
Time for you: a few minutes per step to look and say yes. Claude Code does the rest.

## 1. Replace the old files

In the **top folder of the repo** (where `docker-compose.yml` is):

```bash
git switch develop && git pull
git status                       # only files in .claude/plans and docs/nepali-review-sheet.md should be listed
unzip -o ~/Downloads/website-ui-for-repo.zip -d .
rm .claude/plans/kendra-rebrand.md      # the old untracked copy; that work is done
grep -m1 "Version" .claude/plans/website-ui.md      # must say Version 2
```

`-o` replaces the version 1 files. If you wrote notes in them, copy the notes out first.
`website-assets/` stays out of git, as you set it before.

## 2. Release `develop` first

The live site runs an older build. `develop` holds the rebrand and the Next.js security fix. Test it and release it in your normal way before the website work. You can start Step 3 meanwhile; they do not touch each other.

## 3. Start

```bash
git switch -c feature/website-ui
git add .claude/plans/website-ui.md .claude/plans/website-run-guide.md
git commit -m "Add website UI plan"      # so an undo later cannot remove the plan
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d
claude
```

First message:

```text
Read .claude/plans/website-ui.md (version 2, approved) and
.claude/plans/website-assets/README.md in full. Do Step 3a only.

Rules for all steps:
- One step at a time. Follow section 4 (structure, one source, layers) exactly.
- Search for an existing component before making a new one. Extend it if the plan says so.
- After the step, run the checks in section 9 and open the pages in a browser.
- Show me: what changed, files changed, check results, screenshots beside the design,
  and anything you did not check. Then stop.
- Do not commit until I say "yes, commit". Do not push until I say "yes, push".
- If the code does not match the plan, stop and ask. Do not touch backend/.
```

## 4. Each next step

Start each step in a clean conversation with `/clear`. Then paste, with the right number:

```text
Continue .claude/plans/website-ui.md. Check git log to see what is done.
Do Step N only, with the rules in section 4 and the checks in section 9.
Compare with the pictures in .claude/plans/website-assets/screens/<page>/.
For words, copy/copy.json wins over the pictures.
Show me what changed, the check results and screenshots. Stop before the commit.
```

| Step | What you look at before you say yes |
|---|---|
| 3a Tests | Nothing looks different. The tests pass. You get today's page weight in numbers |
| 3b Nepali addresses | `/login` and `/ne/login` both work in the **old** look. Log in, log out, admin sign-in. If it was not clean, Claude Code says so and uses the fallback |
| 3c Shared base | Nothing looks different. Open 5 app screens |
| 4 Atoms and molecules | The preview page in both modes and both languages. App and admin buttons and fields look as before |
| 5 Message pages | Open a wrong address; see the paused page |
| 6 Legal pages | Text is the same as `copy.json`; the contents list works on the phone |
| 7 About | Beside the picture |
| 8 Landing | Ring turns every 10 seconds; pause works; press the names |
| 9 Contact, Delete | No form is shown yet; call and WhatsApp buttons show when a phone is set in the admin console |
| 10 Log in pages | Right and wrong password, two-step, reset by email (Mailpit), set-password link, forced change, admin sign-in |
| 11 Full check | Everything on a real phone |

To see it on your phone, use the same Wi-Fi and open `http://<laptop IP>:<port>`. If log in does not work there, that can be normal: secure cookies need HTTPS. Then test log in on the laptop.

After Steps 3b, 8 and 10, also run a second look in a clean conversation:

```text
/code-review
```

and after Step 10:

```text
/security-review
```

## 5. When to say yes

Say yes only when all checks pass and it looks like the picture. If something is off, say what you see, for example: "On the phone the button is not full width." Say no if Claude Code:

- changed files outside the step,
- skipped or switched off a test,
- wrote a colour or a sentence straight into a component,
- says "should work" but did not open the page.

## 6. Undo

```bash
git restore . && git clean -nd            # step not committed: undo edits, and LIST new files (removes nothing)
git clean -fd                             # then remove the listed new files, if the list is right
git revert <commit>                       # step already committed
```

Read the list from `git clean -nd` first. Removed files cannot be brought back.

## 7. Details to give when you have them

Phone and email: set them in the admin console; WhatsApp uses the same phone. Tell Claude Code: address, opening hours, and for the legal pages the date, server country, refund rule, liability limit and court district. `npm run check:launch` tells you what is still missing. Do not release until it passes.
