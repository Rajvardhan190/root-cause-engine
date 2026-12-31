# Root-Cause Engine

Connect a website, backend, server and database. Root-Cause Engine checks each part for real, opens an incident by itself when something breaks, and names the part that most likely failed **first**, with the evidence, a confidence level and suggested fixes. It is always labelled a best guess, never a certainty.

> A red light is a symptom. The cause is further down.

### [▶ Try the live demo](https://root-cause-engine-sigma.vercel.app)

No account needed: choose **Explore the live demo**. You get a made-up online shop whose database fails for a few minutes
every half hour, so there is always something to investigate. It runs on a free plan and sleeps when nobody is
visiting, so the first page can take a little while.

![Root Cause page: the Orders database is named as the likely cause of a Checkout API outage, with 95% confidence and the evidence](docs/screenshots/root-cause.jpg)

| What depends on what | One request, followed across services |
| --- | --- |
| ![Dependencies page: the website depends on the API, which depends on the database and the server](docs/screenshots/dependencies.jpg) | ![Traces page: a request timed through the website, the API and the database](docs/screenshots/traces.jpg) |

**Built with:** React, TypeScript, Vite and Tailwind CSS · Java 21 and Spring Boot 3 · PostgreSQL · Docker, hosted on
Vercel with the database on Neon.

## How it works

```mermaid
flowchart TD
    browser["Browser<br/>React + TypeScript"] <-- "pages and data" --> api
    apps["Your apps and computers"] -- "reports, logs, traces" --> api
    targets["Your websites, APIs<br/>and databases"] <-- "HTTP / TCP checks" --> monitor

    api["REST API<br/>login, private workspaces, live updates"]
    monitor["Monitor<br/>checks each part"]
    diagnosis["Diagnosis engine<br/>finds the likely cause"]
    incidents["Incidents<br/>open and close by themselves"]

    api --> diagnosis
    api <--> db[("PostgreSQL")]
    monitor --> db
    monitor --> incidents
    incidents --> alerts["Alerts<br/>Discord, Slack, Telegram, email"]
```

The API, monitor, incidents, diagnosis engine and alerts all run in one Spring Boot server.

**Root-cause rules (no AI guesswork):** find the parts failing at about the same time, follow "A depends on B" links, treat a failing part with no failing dependency as a candidate cause and the parts above it as knock-on effects, then score confidence (higher when failure order fits the chain, lower when it contradicts it or something can't be checked).

## What is real today, and what is not

| Live | Coming soon |
| --- | --- |
| Private workspace per account (nobody sees anyone else's data) | Payments (code written, needs Razorpay test keys) |
| Live demo online | Public sign-ups on the hosted site (they work when you run it yourself) |
| Connect website / backend / server / database as a project | |
| Real checks, response times, 30-day uptime and history | |
| Automatic incidents (open and close), "I'm on it", notes | |
| One-click incident report (postmortem draft, Markdown) | |
| Dependency chain diagram | |
| Automatic root cause + quick and proper fixes (uses CPU/memory too) | |
| Alerts (Discord, Slack, Telegram, email) | |
| HTTPS certificate expiry tracking + warnings at 14 and 3 days | |
| Uptime goals (SLO) with a 30-day downtime budget | |
| Computer/server CPU, memory, disk: "Track a computer" on Metrics gives a personal agent download (Windows .bat with nothing to install, or Node.js for Linux/macOS) | |
| Plans enforced on the server: 7-day Pro trial for every new account (no card); then Free = up to 3 website/API checks, alerts, 7 days of incidents; Pro = everything, unlimited, 90 days, one month per payment (early renewals add on) | |
| Logs sent by an app (7-day retention, filter by level) | |
| Request traces sent by an app, drawn across services | |
| Database health reported by your own backend (no password shared) | |
| Live updates (server-sent events, no waiting for a refresh) | |
| Metrics, Dependencies, Logs, Traces and Root Cause pages on real data | |
| Public status pages | |
| Admin console with audit log | |

The old sample incidents and signals are removed. The marketing home page shows one clearly labelled sample investigation.

## How it works for your clients

Once the app is hosted on your own domain (say `https://rootcause.yourdomain.com`), a client never sees this
project folder. Everything happens in their browser:

1. **Sign up** on your website. Their account is a private workspace; no other client can see anything in it.
2. **Try everything for 7 days.** Every new account starts with a free Pro trial, no card needed. After 7 days it
   moves to Free: website and API checks (up to 3), alerts and incidents keep working; the Pro pages (logs,
   metrics, traces, dependencies, root cause, connected apps and computers) show an Upgrade button instead.
   Upgrading happens inside the dashboard (Razorpay); Pro lasts one month per payment, and if it isn't renewed
   the account falls back to Free without losing data.
3. **Connect their things:**
   - *Websites, backends, servers, databases*: just type the address on the Services page. Your server checks
     them from the internet; nothing to install.
   - *Their own computers or servers* (CPU, memory, disk): Metrics, "Track a computer", download the agent.
     The file already contains their secret key and **your** server's address. On Windows they double-click it
     (no install) and answer Y to keep it running after restarts; on Linux/macOS they run it with Node.js.
   - *Their apps*: send reports, logs and traces to `https://<your domain>/api/ingest` with their key (Docs page).
4. **Get told when something breaks**: alerts to their own Discord, Slack, Telegram or email, a root-cause
   analysis, and an optional public status page for their customers.

For you (the owner): `TRACK-THIS-PC.bat` is only a shortcut for tracking the computer that runs the app itself.
`COMPLIMENTARY_PLAN_EMAILS` gives accounts Pro without paying (your own account is set up this way).

## Run it (Windows)

Requirements: JDK 21+, Node.js, PostgreSQL with an empty database named `rootcause`.

1. Copy `secrets.local.ps1.example` to `secrets.local.ps1` and fill in `DB_PASSWORD`, `JWT_SECRET`, `ALERT_SECRET`. This file is git-ignored; never upload it.
2. Double-click **START.bat**. It starts PostgreSQL, the backend and the frontend, then opens http://localhost:5173.
3. Double-click **STOP.bat** to stop everything.

Run the backend tests (they use your real local database and roll back):

```powershell
.\run-tests.ps1
```

## Demo: break it on purpose

1. Start the app, sign up, and on **Services** choose "I have a website" and add a project using the Demo Shop addresses (website `http://localhost:9001`, backend `http://localhost:9002/health`, database `localhost:9003`).
2. Double-click **START-DEMO.bat** and open http://localhost:9000.
3. Press **Stop** on the database. Within about a minute the backend and website fail too.
4. Open the new incident: the diagnosis names **Database** as the likely cause and the website and backend as affected, with suggested fixes.
5. Press **Start** on the database to see the incidents close by themselves.

## Security notes

- No passwords or secrets are stored in the code. They come from environment variables (loaded from `secrets.local.ps1`).
- Passwords are BCrypt-hashed; app API keys are stored only as hashes; alert webhooks and bot tokens are encrypted (AES-256-GCM).
- Every account has a private workspace. Each request is scoped to the signed-in account's own services
  (`security/Tenancy` + `ServiceRepository.findOwned`); another account's data answers 404, as if it didn't exist.
  Alerts for an outage only go to the owner's own channels.
- Alert senders only accept the providers' own webhook addresses (discord.com, hooks.slack.com, Telegram's API),
  so the server can't be pointed at internal addresses.
- The system never asks for a customer's database password.
- Suggested fixes are advice only; nothing is ever run automatically.
- Monitors can never reach the cloud metadata address (169.254.x.x); private addresses are refused too when
  `ALLOW_PRIVATE_TARGETS=false` (`catalog/TargetPolicy`), including after redirects.
- Password guessing is throttled (`auth/LoginThrottle`); password-reset codes are only emailed (or shown on screen
  when `RESET_CODE_IN_RESPONSE=true`, for local use only), and the answer never reveals whether an email exists.
- Request bodies are size-limited (256 KB for app reports, 1 MB otherwise); errors return clean JSON, never internals.

## Testing

`run-tests.ps1` runs 302 backend tests, including randomized "fuzz" tests that check each algorithm against
1000+ random cases (`*FuzzTest`), and integration tests against the real local database (rolled back afterwards).

## Account security (built in)

| Protection | Where |
| --- | --- |
| Two-step login with any authenticator app (RFC 6238 codes), 10 one-time recovery codes | `auth/Totp`, `auth/TwoStepService`, Account & security page |
| Passwords: 8-64 chars, common ones refused, checked against known leaks via Have I Been Pwned (k-anonymity: only 5 hex characters of a SHA-1 fingerprint are sent) | `auth/PasswordPolicy` |
| Wrong-password limits (8 per account / 40 per network per 15 min), sign-up limit (10 per network per 15 min) | `auth/LoginThrottle` |
| Change password and "sign out everywhere" end all other sessions (token version in every JWT) | `security/JwtService`, `JwtAuthFilter` |
| Reset codes go only to the inbox and are stored as SHA-256 fingerprints | `auth/AuthService` |
| "Remember me" off = signed out when the browser closes | `lib/api.ts` |
| Download my data (JSON, no secrets) and delete my account | `/api/account/export`, `DELETE /api/account` |
| Security headers on the API (CSP, no framing, no-referrer, HSTS on HTTPS) and a strict Content-Security-Policy in the built website | `SecurityConfig`, `vite.config.ts`, `public/_headers` |
| Database backups: double-click **BACKUP.bat** (keeps the newest 14 in `backups/`, which is never uploaded) | `backup.ps1` |

## Free websites and tools for security

- **Cloudflare (free plan)** - put in front of the hosted site: free HTTPS, DDoS protection, a basic firewall (WAF) and bot protection.
- **Let's Encrypt** - free HTTPS certificates (most hosts set this up automatically).
- **Have I Been Pwned** - already used for the leaked-password check; also check your own emails at haveibeenpwned.com.
- **Mozilla Observatory** (developer.mozilla.org/observatory) and **securityheaders.com** - scan the hosted site's security headers.
- **SSL Labs** (ssllabs.com/ssltest) - grades the hosted site's HTTPS setup.
- **OWASP ZAP** (zaproxy.org) - free scanner that attacks your own site to find common holes. Only scan sites you own.
- **GitHub Dependabot** (free on GitHub) and `npm audit` - warn about vulnerable libraries. `npm audit` is clean today.
- **Bitwarden** (free) - a password manager, so every account gets a different strong password.
- **Google Authenticator / Microsoft Authenticator / Authy** (free apps) - for two-step login, here and on your other accounts.

## Before hosting for other people

1. In the secrets: `RESET_CODE_IN_RESPONSE=false`, `ALLOW_PRIVATE_TARGETS=false`, real `SMTP_*` settings,
   and long random `JWT_SECRET` / `ALERT_SECRET`.
2. Create the `ADMIN_EMAIL` account yourself first (that email is given the admin role; emails aren't verified yet),
   and switch on two-step login for it.
3. Serve the site only over HTTPS (Cloudflare / Let's Encrypt), set `CORS_ORIGINS` to the real website address,
   and set `VITE_API_ORIGIN` when building if the API is on a different address.
4. Keep the database private (no public port), use a long random database password, and run BACKUP.bat regularly
   (or a scheduled backup), with a copy stored somewhere else.
5. After it is live: scan it with Mozilla Observatory, SSL Labs and (carefully) OWASP ZAP.

To put the read-only live demo online, follow `DEPLOY.md`. To save your changes and upload them to GitHub,
double-click **UPLOAD-TO-GITHUB.bat** (it checks for passwords first).

See `ROADMAP.md` for what is planned next and `ACTIVITY-LOG.md` for what was done when.
