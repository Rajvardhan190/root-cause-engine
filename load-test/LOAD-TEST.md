# Load test

**Question:** what happens when many people use the app at the same moment?

**Short answer:** on one laptop it served **up to 2,000 simultaneous users with zero errors**. Pages got slower as it filled up, but nothing crashed, timed out or answered wrongly. Login floods are stopped by the login limits.

## How it was tested (2026-11-15)

- Tool: `load-test/load-test.js` (plain Node.js, nothing to install).
- What a "user" does: sends a request, waits for the answer, and **immediately** sends the next one, for 15 seconds per level. That is far harder than real people, who click every few seconds. Levels: 100, 250, 500, 1,000 and 2,000 users at once.
- Signed-in pages use the read-only demo account (session cookie), so the test changes no data.
- Machine: one laptop (16 logical CPUs, 16 GB RAM) running **everything at once**: the backend (Spring Boot), PostgreSQL, the website server, the live sample-data agents, **and the load generator itself**. A real server would not share its CPU with the test, so these numbers are on the pessimistic side.
- Run it yourself: start the app (`START.bat`), then `node load-test/load-test.js`.

## Results

p50 / p95 = half / 95% of the answers came back within this time.

| Page | Users at once | Requests per second | p50 | p95 | Errors |
|---|---:|---:|---:|---:|---:|
| Pricing plans (public) | 100 | 3,265 | 27 ms | 48 ms | 0% |
| | 500 | 3,450 | 141 ms | 185 ms | 0% |
| | 1,000 | 3,197 | 295 ms | 434 ms | 0% |
| | 2,000 | 2,901 | 614 ms | 820 ms | 0% |
| Services list (signed in) | 100 | 1,265 | 73 ms | 107 ms | 0% |
| | 500 | 1,099 | 416 ms | 766 ms | 0% |
| | 1,000 | 1,051 | 824 ms | 2.4 s | 0% |
| | 2,000 | 827 | 1.8 s | 6.4 s | 0% |
| Incidents (signed in) | 100 | 1,173 | 76 ms | 161 ms | 0% |
| | 500 | 1,193 | 387 ms | 575 ms | 0% |
| | 1,000 | 1,016 | 842 ms | 2.9 s | 0% |
| | 2,000 | 1,079 | 1.5 s | 5.0 s | 0% |
| Login, 50 attackers guessing passwords | 50 | 4,166 answers | 10 ms | 18 ms | 17 guesses checked, the rest refused (HTTP 429) |

A first run before the fixes below gave similar numbers (signed-in pages 850–1,700 requests per second, also 0% errors). Runs on a laptop differ by roughly ±20% from one to the next.

## What the numbers mean

- **Capacity:** the server keeps answering about **1,000–1,500 signed-in requests per second** (about 3,000 for public pages) whatever the number of users. More users just means each waits longer in line.
- **Real people:** someone using the dashboard makes roughly one request every 5–10 seconds, so about 1,000 requests per second is **several thousand people active at the same moment** on this one laptop. Answers stay under one second for 95% of requests up to about **500 simultaneous back-to-back users**.
- **Errors: none at any level.** It slows down gracefully instead of falling over.
- **Login is slow on purpose:** each password check is a BCrypt cost-12 hash (about a quarter of a second of CPU), so stolen hashes are expensive to crack. The login limits refuse a flood of guesses within milliseconds, which also protects the CPU.

## What was fixed because of this test

1. **The incidents list asked the database for every incident of every account**, then threw away the ones that weren't yours. It now asks only for your services' incidents (`IncidentRepository.findByServiceIdInOrderByDisplayOrder`). Before, it got slower with every new account; now it doesn't.
2. **Missing database indexes** (migration `V3__indexes_for_load.sql`): on `services(owner)`, used by almost every signed-in request; `incidents(service_id)`; and `signals(source)`. With today's small data the difference is within the noise, but without them every lookup would read the whole table once there are thousands of accounts.

## 10,000 or 1 lakh (100,000) people at once?

- **On this laptop with a share link: no.** The free Cloudflare quick link is meant for testing, the laptop's home internet would choke first, and the numbers above are the ceiling of one machine.
- **10,000 at once, properly hosted: realistic.** Serve the website files from a CDN (most of the traffic), run the backend on a server with 4–8 CPUs, use a managed PostgreSQL, and run 2–3 copies of the backend behind a load balancer. Nothing in the app needs to change for that: the session is a signed cookie, so any copy can answer any request.
- **1 lakh at once:** the same setup with more backend copies, plus caching of the per-request account lookup and a read replica for the database.

## Next steps for speed (later)

- Cache the signed-in user and plan lookups for a few seconds (each request currently reads the user from the database).
- Tune the database connection pool (`spring.datasource.hikari.maximum-pool-size`) on a real server.
- Run the load test from a second machine against a hosted copy, for numbers that don't share the CPU with the test.
