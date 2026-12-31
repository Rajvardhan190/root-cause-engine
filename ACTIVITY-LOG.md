# Activity log

What was done on the project, by date. Dates come from the git history.
Entries for 15 and 16 November were added on 21 November from the commit history.

## 2026-11-15

**Security: stronger password hashing (roadmap L8)**
- BCrypt cost raised from 10 to 12, so stored passwords are much slower to crack.
- Older password hashes are upgraded automatically the next time each person logs in.
- New test: `PasswordHashUpgradeIntegrationTest`.
- Commit `8192f83`.

**Testing: load test up to 2,000 simultaneous users**
- Wrote `load-test/load-test.js` and ran it at 100, 250, 500, 1,000 and 2,000 users at once.
- Result: no errors at any level; the server kept answering about 1,000 to 1,500 signed-in requests per second. Write-up in `load-test/LOAD-TEST.md`.
- Fixes it found: new database indexes (`V3__indexes_for_load.sql`), and the incidents list now asks the database for one account's incidents only instead of loading everyone's and filtering.
- Commit `51d93b3`.

## 2026-11-16

**Frontend redesign experiment (branch `redesign/hallmark`, original frontend kept)**
- Tried a full visual redesign of the website and the app: a new design system, rebuilt public pages, a new app shell and new layouts for every app screen, all tested (type check, build, backend tests).
- Restored the original colours at the end of the day.
- Decision: keep the original frontend for now. The experiment is kept in the history but is not part of the live version.
- 11 commits, `4686edb` to `8b35ecd`; recorded in main's history on 21 Nov by a merge that keeps the original frontend.

## 2026-11-21

**Security: longer random status-page links (roadmap L9)**
- Status page links now end in 10 random characters instead of 6.
- New "New link" button gives a status page a fresh link; the old link stops working at once (owner only).
- Three new tests; 281 tests pass.
- Commit `c33b24e`.

## 2026-11-25

**Security: rate limit for "Explore the live demo" (roadmap L10)**
- The demo sign-in needs no password, so it is now limited: 30 per network address and 600 in total every 15 minutes. Past that, the visitor is told how many minutes to wait.
- The limit is checked first, so it holds even when the demo is switched off.
- Three new tests; 284 tests pass.
