# Small known issues

**Status, 30 December 2026:** causes found, decisions made, fixes 1 to 4 are done and checked. Branch `fix/small-known-issues`.

## 1. Two-step login test fails by chance
- **Cause:** the login itself is right. The test turns two-step login on with a code, then works out "the same code" again from the clock. If a new 30-second step starts in between, it gets the next code, which is valid, so the test fails.
- **Fix:** the tests in `test_mfa.py` hold the clock of the code check still. Nothing in the app changes.
- **Found beside it:** two tests in `test_sales.py` had the year 2026 written in and would fail from 1 January 2027. They now accept any year.

## 2. Activity shows raw codes
- **Cause:** "Merged two customers" prints its counts as raw JSON (`Moved: {"conversations":1,...}`). Lead actions, a locked account and changing business have no label, so Nepali shows English. Most field names in the change lines have no label either.
- **Fix:** show counts as words and leave out zeros; add the missing labels in both languages; leave out internal ids (lead entries showed the owner as one); add a test that fails when a new action has no label.

## 3. Invoice PDF stored twice
- **Cause:** the background job and a person opening the PDF can both make it at the same moment. Both store a file, one of which is never used again, and the test showed that the second person even gets an error.
- **Fix:** lock the invoice row before making the PDF, so the second one waits and uses the first file.
- **Found beside it:** an invoice cancelled after its PDF was made still opens the old PDF, without "Cancelled" on it. **Decided:** fix it too; a cancelled invoice gets a new PDF, and the original file stays stored.

## 4. Lost renewal answer logs a person out
- **Cause:** the server takes each renewal token once. If its answer is lost on a bad connection, the browser sends the old token again, and the server ends the login as if it was stolen.
- **Decided:** 60 seconds.
- **Fix:** for 60 seconds, accept the token just replaced, but only if its replacement was never used. The unused replacement stops working. Any other second use still ends the login.

## 5. "TEST Deletion Shop" in the local database
- 2 customers, 3 orders, 1 invoice, 32 activity entries, 1 owner. The app has no way to delete a shop. **Decided:** keep it.

## Checks
- New tests that fail before each fix and pass after; all backend and frontend tests, types, lint, both languages, build.
- On 8095: Activity in English and Nepali, the PDF of a cancelled invoice, and a renewal whose answer is thrown away.
