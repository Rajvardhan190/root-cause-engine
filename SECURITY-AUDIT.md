# Security audit: Root Cause Engine (2026-10-31)

Scope: the whole project, including the Spring Boot backend (`server/`), the React/Vite frontend (`root-cause-engine/`), the scripts (`start-all.ps1`, `backup.ps1`, `SHARE-ONLINE.bat`), the configuration, and the local PostgreSQL set-up.
Method: reading the actual code, plus checks on this laptop. Those checks were:
- secret strength (lengths only; no values were read out);
- `npm audit` on the frontend packages;
- the Postgres network configuration.

## Verdict

**Not safe to deploy yet.**
- **Two Critical issues and four High issues** must be fixed first. The worst one: whoever signs up first with the admin email on a fresh server becomes the administrator.
- **After those fixes**, the app is in good shape for a student/demo deployment. The core design is sound: accounts are separated, passwords are hashed, the API checks permissions on the server, there's no SQL injection, there are strong security headers, and secrets are kept out of the code.
- **Before taking real paying customers**, fix the Medium items too.

| # | Issue | Severity |
|---|---|---|
| C1 | First sign-up with the admin email becomes ADMIN | **Critical** |
| C2 | Development switches on: reset codes shown on screen, private-network checks allowed | **Critical** (when deployed) |
| H1 | Admin/demo emails use a domain you don't own (rootcause.io) | **High** |
| H2 | No email verification at sign-up | **High** |
| H3 | Weak database password; app connects as the `postgres` superuser; `ddl-auto=update` | **High** |
| H4 | Backend framework out of support (Spring Boot 3.3.5) | **High** |
| M1 | Behind a proxy/tunnel every visitor looks like one IP: per-IP limits turn global, and HSTS is not sent | Medium |
| M2 | Anyone can lock a victim's account (8 failed logins / reset requests) | Medium |
| M3 | "Send test alert" has no limit, so it can be used to spam through your email account | Medium |
| M4 | Free trials + sample data can be abused to fill the database and send outbound requests | Medium |
| M5 | Login token kept in localStorage (stolen if any XSS ever slips in) | Medium |
| M6 | Backups: manual, unencrypted, on the same disk, restore never tested | Medium |
| M7 | No Razorpay webhook: a payment can be taken without the plan being activated | Medium |
| M8 | SSRF leftovers: DNS-rebinding gap, a few private ranges missed, port scanning of other hosts | Medium/Low |
| L1–L10 | Smaller items (see the end) | Low |

---

## CRITICAL

### C1. The first person to sign up with the admin email becomes ADMIN
**Code:** `server/src/main/java/com/rootcause/server/auth/AuthService.java`
```java
User user = new User(..., passwordEncoder.encode(request.password()), roleForEmail(email));
...
private Role roleForEmail(String normalizedEmail) {
    return normalizedEmail.equals(adminEmail) ? Role.ADMIN : Role.USER;
}
```
`application.properties` sets `app.admin-email=${ADMIN_EMAIL:admin@rootcause.io}`, and that address is written in the README too.

**Why it's a problem:**
- On a freshly deployed server the database is empty, so the admin account doesn't exist yet.
- Sign-up doesn't verify that you own the email (see H2).
- So **whoever registers `admin@rootcause.io` first gets the admin role**.

**How an attacker uses it:**
1. Open the new site and sign up as `admin@rootcause.io` with any password. They're now admin.
2. In the Admin Console they see every user's email.
3. They create one-time password-reset codes for any account, which means taking over any account.
4. They can delete users and projects, and read payments.

**Fix:** never hand out admin at sign-up. Create (or promote) the admin once, at start-up, from private settings:
```java
// AuthService.signup(): every new account is a normal user
User user = new User(request.name().trim(), email, request.company().trim(),
        passwordEncoder.encode(request.password()), Role.USER);
```
```java
// New: auth/AdminBootstrap.java - runs once at start-up
@Component
public class AdminBootstrap implements ApplicationRunner {
    private final UserRepository users; private final PasswordEncoder encoder;
    private final String email; private final String initialPassword;
    public AdminBootstrap(UserRepository users, PasswordEncoder encoder,
                          @Value("${app.admin-email}") String email,
                          @Value("${ADMIN_INITIAL_PASSWORD:}") String initialPassword) { ... }
    @Override public void run(ApplicationArguments args) {
        if (users.countByRole(Role.ADMIN) > 0) return;               // an admin already exists
        users.findByEmail(email.toLowerCase(Locale.ROOT)).ifPresentOrElse(u -> {
            u.setRole(Role.ADMIN); users.save(u);                     // promote your own existing account
        }, () -> {
            if (initialPassword.length() < 16) throw new IllegalStateException(
                "Set ADMIN_INITIAL_PASSWORD (16+ characters) to create the admin account.");
            users.save(new User("Administrator", email.toLowerCase(Locale.ROOT), "Admin",
                    encoder.encode(initialPassword), Role.ADMIN));
        });
    }
}
```
Also remove the `:admin@rootcause.io` default, so `ADMIN_EMAIL` must be set on purpose: `app.admin-email=${ADMIN_EMAIL}`.

### C2. Development "safety switches" are on
**Code:**
- `secrets.local.ps1` sets `$env:RESET_CODE_IN_RESPONSE = "true"` and `$env:ALLOW_PRIVATE_TARGETS = "true"`. `START.bat` loads them.
- `application.properties` defaults to `app.monitor.allow-private-targets=${ALLOW_PRIVATE_TARGETS:true}`.

**Why it's a problem:**
- **Reset codes on screen.** With `RESET_CODE_IN_RESPONSE=true`, "Forgot password" shows the reset code to whoever typed the email. Anyone who knows (or guesses) an email can set a new password for that account.
- **Private targets.** With `ALLOW_PRIVATE_TARGETS=true`, a user can add a "monitor" for `http://localhost:…`, `192.168.x.x` and similar. The server then reaches into its own network (SSRF): your router page, the database port, other internal services. The check results (up/down, response time, redirects) leak what's there.
- Today you only run locally, and **SHARE-ONLINE.bat already forces both off**. But running `START.bat`, or deploying a server with the same secrets file, exposes both. The `true` default in `application.properties` means a server deployed without that variable is open to SSRF.

**How an attacker uses it:** "Forgot password" → type the victim's email → the code appears on screen → log in as the victim. Or add a monitor `http://127.0.0.1:5432` / `http://192.168.1.1/admin` and read the results.

**Fix:**
```properties
# application.properties: safe defaults, local convenience only by explicit opt-in
app.monitor.allow-private-targets=${ALLOW_PRIVATE_TARGETS:false}
```
```java
// Refuse to start with reset codes on screen unless the app is clearly local-only
@Component
class UnsafeSettingsGuard implements ApplicationRunner {
    UnsafeSettingsGuard(@Value("${app.auth.reset-code-in-response}") boolean codes,
                        @Value("${app.public-url}") String publicUrl) {
        if (codes && !publicUrl.startsWith("http://localhost"))
            throw new IllegalStateException("RESET_CODE_IN_RESPONSE=true is only allowed on localhost.");
    }
    public void run(ApplicationArguments a) {}
}
```
On the real server set `RESET_CODE_IN_RESPONSE=false`, `ALLOW_PRIVATE_TARGETS=false`, `PUBLIC_URL=https://your-domain`, and configure SMTP so reset codes go by email.

---

## HIGH

### H1. The admin and demo accounts use a domain you don't control
**Code:**
- `app.admin-email` defaults to `admin@rootcause.io`.
- `DemoWorkspace.EMAIL = "demo@rootcause.io"`.

**Why it's a problem:** once SMTP is configured, "Forgot password" for `admin@rootcause.io` **emails the reset code to whoever owns rootcause.io**, and that isn't you.

**How an attacker uses it:** the owner of that domain (or anyone who registers it once it expires) requests a reset for `admin@rootcause.io`, receives the code, and takes over your admin account.

**Fix:**
- Set `ADMIN_EMAIL` to an address you own (for example your Gmail).
- Give the demo account an address on a domain that can never receive mail, such as `demo@example.invalid`. `.invalid` is reserved for exactly this.
- Refuse password resets for the demo account:
```java
if (DemoWorkspace.EMAIL.equals(email)) return Optional.empty();   // in createPasswordResetToken
```

### H2. No email verification at sign-up
**Code:** `AuthService.signup` saves the account at once. Nothing proves that the person owns the email.

**Why it's a problem:**
- Anyone can register **someone else's** email address.
- Combined with C1 this gives admin rights. Combined with `COMPLIMENTARY_PLAN_EMAILS` it gives free Pro: if the attacker registers your complimentary address before you do, they get Pro.
- It also makes mass fake sign-ups easy (M4).

**Fix:** send a 6-digit code by email at sign-up (or a link), and keep the account inactive until it's entered. At minimum, require verification before giving out any privilege tied to an email (admin, complimentary Pro).

### H3. Database: weak password, superuser account, automatic schema changes
**Code:**
- `secrets.local.ps1`: `DB_PASSWORD` is **9 characters, digits only**.
- `spring.datasource.username=${DB_USERNAME:postgres}`.
- `spring.jpa.hibernate.ddl-auto=${DB_DDL:update}`.

**Why it's a problem:**
- A 9-digit password falls to a brute-force attack in minutes if the database port is ever reachable. Locally it's protected only because `pg_hba.conf` allows localhost.
- The app logs in as **`postgres`, a superuser**. Any bug or injection in the app then has full control of every database on that server, and can even run operating-system commands through `COPY ... PROGRAM`.
- `ddl-auto=update` lets the app change tables by itself in production.

**Fix:**
```sql
CREATE ROLE rce_app LOGIN PASSWORD '<40+ random characters>';
GRANT CONNECT ON DATABASE rootcause TO rce_app;
GRANT USAGE ON SCHEMA public TO rce_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO rce_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO rce_app;
```
```properties
spring.datasource.username=${DB_USERNAME}
spring.jpa.hibernate.ddl-auto=${DB_DDL:validate}   # run schema changes with Flyway migrations
```
Also set `listen_addresses = 'localhost'` in `postgresql.conf` (L5). Never open port 5432 to the internet.

### H4. The backend framework is out of security support
**Code:** `server/pom.xml` uses `spring-boot-starter-parent` **3.3.5** (October 2024). Open-source support for Spring Boot 3.3.x ended in mid-2025, so Spring Framework, Spring Security, Tomcat and Jackson no longer get security patches through this version.
- Example of a fixed bug you're missing: Spring Security's `BCryptPasswordEncoder` accepted passwords longer than 72 bytes as matching after only their first 72 bytes (CVE-2025-22228).
- Your 64-character password limit makes this hard to exploit, but 64 non-English characters can exceed 72 bytes.

**Fix:** move to a currently supported Spring Boot release (the latest 3.5.x, or 4.x), then run `run-tests.ps1`. Add a dependency scanner so this doesn't happen again:
```xml
<plugin>
  <groupId>org.owasp</groupId><artifactId>dependency-check-maven</artifactId>
  <version><!-- latest --></version>
</plugin>
```
(The frontend is fine: `npm audit` found **0 vulnerabilities**.)

---

## MEDIUM

### M1. Behind a proxy or tunnel every visitor has the same IP
**Code:** `AuthController` uses `http.getRemoteAddr()` for `LoginThrottle` (40 failed logins per IP per 15 minutes, 10 sign-ups per IP per hour). Spring's HSTS header is only sent on HTTPS requests.

**Why it's a problem:**
- Through Cloudflare (SHARE-ONLINE) or any hosting proxy, every request arrives from `127.0.0.1` or the proxy's IP.
- **One attacker who fails 40 logins blocks logins for everyone.** The 10-sign-ups-per-hour limit becomes 10 for the whole world.
- Spring also thinks every request is plain HTTP, so it never sends the HSTS header.

**Fix:** run only behind your own trusted proxy and tell Spring to read its headers:
```properties
server.forward-headers-strategy=native
server.tomcat.remoteip.internal-proxies=127\\.0\\.0\\.1|::1   # only trust your own proxy
```
Make sure the proxy overwrites, not appends, `X-Forwarded-For` (Cloudflare sets `CF-Connecting-IP`).

### M2. Anyone can lock a victim out of their account
**Code:** `LoginThrottle.MAX_PER_ACCOUNT = 8` in a 15-minute window. `forgotPassword()` also calls `throttle.failed(account, ...)`.

**Why it's a problem:** an attacker who knows your email sends 8 wrong logins, or 8 "forgot password" requests, every 15 minutes. You can never log in.

**Fix:**
- Count failures per (account + IP) for the hard block.
- Per account only, add a growing delay (1 s, 2 s, 4 s…) instead of a lock.
- Don't count "forgot password" against login. Give it its own limit, for example 3 per hour per account.

### M3. "Send test alert" can be used to spam
**Code:** `AlertController.test()` sends a real message on every call, with no limit.

**Why it's a problem:** a user creates an email channel with someone else's address and calls `/api/alerts/channels/{id}/test` in a loop. Your SMTP account (Gmail) sends thousands of emails, gets flagged as spam, and is suspended. Discord and Telegram webhooks can be flooded the same way.

**Fix:**
```java
// AlertController.test(): at most 5 tests per channel per hour
long recent = log.countByChannelIdAndEventAndCreatedAtAfter(id, AlertLogEntity.TEST, Instant.now().minus(Duration.ofHours(1)));
if (recent >= 5) return ResponseEntity.status(429).body(new ApiError("too_many_tests", "Try again in an hour."));
```
Also verify email channels: the recipient has to confirm before alerts are sent.

### M4. Mass sign-ups can exhaust resources
**Code:**
- Every sign-up gets a 7-day trial with **unlimited services** at 15-second check intervals.
- `SampleData` adds 5 services and about 1,150 history rows per account, and its agent writes 4 reports every 30 seconds for every trial/Pro account.
- Sign-up is only limited per IP (and see M1).

**Why it's a problem:** with no email verification and many IPs, an attacker creates hundreds of accounts. Each one adds sample data and live writes, plus hundreds of monitors pinging any public website every 15 seconds. Your database fills up, and your server becomes a small DDoS tool against third parties.

**Fix:**
- Email verification (H2).
- Hard caps even on Pro, for example 100 services per account and 1,000 checks per minute per account.
- Run the sample agent only for accounts active in the last 24 hours, for example `lastLoginAt > now - 1 day`.
- A global cap on new accounts per hour.

### M5. The login token is kept in localStorage
**Code:** `root-cause-engine/src/lib/api.ts` (`localStorage.setItem(TOKEN_KEY, token)`).

**Why it's a problem:** any JavaScript running on the page can read localStorage. If an XSS bug ever appears, the attacker steals the token and has the account for up to 24 hours.
- **Today the risk is low:** React escapes everything, there's no `dangerouslySetInnerHTML`, `innerHTML` or `eval`, and the production build has a strict CSP (`script-src 'self' https://checkout.razorpay.com`).

**Fix (later):** keep the CSP strict, and never add inline scripts or third-party script tags. The stronger fix is to move the token into an `HttpOnly; Secure; SameSite=Strict` cookie and add a CSRF token.

### M6. Backups
**Code:** `backup.ps1` runs `pg_dump -F c` into `backups/`. It runs only when you start it, the files aren't encrypted, they sit on the same disk, and nothing deletes old ones or tests a restore.

**Why it's a problem:**
- The dump contains every email, password hash, payment and incident.
- A stolen or broken laptop means the backups go with the data.
- A backup that has never been restored may not work when you need it.

**Fix:**
- Schedule it daily (Task Scheduler).
- Encrypt it, for example `7z a -p -mhe=on backup.7z file.dump`.
- Copy it off the machine (Google Drive or OneDrive folder), keep 14 days.
- Do a test `pg_restore` into a scratch database once a month.
- In production, use your provider's automatic backups with point-in-time recovery.

### M7. No payment webhook
**Code:** `PaymentController.verify` is called only by the browser after Razorpay's pop-up closes.

**Why it's a problem (business integrity):** if the customer's browser closes, crashes or loses the internet right after paying, Razorpay has captured the money but your app never marks the account Pro.

**Fix:** add `POST /api/payments/webhook`.
- Check the `X-Razorpay-Signature` header with the webhook secret, using a constant-time comparison like `verifySignature` already does.
- Mark the payment as paid on `payment.captured`.
- Process each event only once.

### M8. SSRF leftovers (the protection is otherwise good)
**Code:** `TargetPolicy` / `MonitorService`.
- **What's already good:** the address is resolved and checked, every redirect is re-checked, and 169.254.x.x is always blocked.
- **DNS rebinding:** the check resolves the name, and the HTTP client resolves it again when it connects. A hostile DNS server can answer "public IP" the first time and "127.0.0.1" the second.
- `100.64.0.0/10` (carrier-grade NAT) and `0.0.0.0/8` aren't blocked.
- TCP checks let users probe any port on any public host.

**Fix:**
- Connect to the exact IP that was checked (resolve once, then pass that IP and set the `Host` header).
- Add the missing ranges.
- Limit TCP checks to common service ports, or to paid plans.

---

## LOW

| # | Where | Problem | Fix |
|---|---|---|---|
| L1 | `AuthService.signup` | "An account with that email already exists" tells anyone whether an email is registered | Same message either way, plus an email to the owner |
| L2 | `LoginThrottle` | Map keys are never removed, so memory grows with random emails | Drop empty entries, or use a cache with expiry |
| L3 | `LiveEvents.register()` | Unlimited live-update connections per user | Cap at about 3 per user |
| L4 | `PaymentController.createOrder` | Unlimited Razorpay order creation | About 10 per user per hour |
| L5 | `postgresql.conf` | `listen_addresses = '*'` (`pg_hba` only allows localhost, so not exposed today) | `listen_addresses = 'localhost'` |
| L6 | `demo/demo-shop.js` | `listen(port)` on every network interface: anyone on your Wi-Fi can reach the breakable demo shop | `listen(port, '127.0.0.1')` |
| L7 | `TeamManagementPanel.tsx`, `src/data/*-mock.ts`, `rootCauseApi.ts` | Unused or mock code still shipped | Delete what's unused |
| L8 | `SecurityConfig.passwordEncoder()` | BCrypt cost 10 | `new BCryptPasswordEncoder(12)` |
| L9 | `StatusPageController` | Status page links are guessable from the project name (they're public by design) | **Fixed:** every link ends in 10 random characters (about 3.6 million billion per name), and the owner can make a new link at any time, which stops the old one working |
| L10 | `/api/auth/demo` | Anyone can get a demo token (read-only, by design) | **Fixed:** limited to 30 demo sign-ins per address and 600 in total per 15 minutes; past that the visitor is told how long to wait (429) |

---

## Checked and found OK

- **Secrets:**
  - `secrets.local.ps1`, `*.local`, `.env` and `backups/` are git-ignored.
  - No secret has a default value in `application.properties` (DB password, JWT and alert secrets are required).
  - The JWT secret is 64 characters and the alert secret is 43.
  - The Razorpay secret is only on the server.
  - Nothing secret is in the frontend.
  - The template `secrets.local.ps1.example` holds placeholders only.
- **Passwords:**
  - BCrypt hashing, with an 8–64 character policy plus a common-password list and a breached-password check (k-anonymity: the password never leaves the server).
  - Reset codes are random (122 bits), stored only as a fingerprint, valid for 30 minutes and single-use.
  - Changing the password signs out every other device.
- **Login:**
  - The same "Incorrect email or password" message either way, with a fake BCrypt check so timing doesn't reveal which emails exist.
  - Optional two-step login (TOTP) with an encrypted secret and hashed recovery codes.
  - JWT signed with HS256/512; the role and token version come from the database on every request, so demotion and "sign out everywhere" work at once.
  - Two-step tickets can't be used as login tokens.
- **Admin:** `/api/admin/**` requires the ADMIN role on the server, not just hidden in the UI. Nobody can demote or delete themselves or the main admin, at least one admin always remains, and every admin action is in the audit log.
- **Account data separation:** every service, incident, note, link, signal, log, trace, metric, alert channel, alert history, status page and the data export filter by the signed-in owner. Unknown or other people's ids answer 404, so they don't even reveal that the item exists.
- **SQL injection:** none found. All queries are Spring Data / JPQL with parameters; the only hand-written SQL uses no user input.
- **XSS:** React escapes everything, and there are no `dangerouslySetInnerHTML`, `innerHTML` or `eval` sinks. Production CSP: `default-src 'self'`, `script-src 'self'` plus Razorpay, `object-src 'none'`, `frame-ancestors 'none'`.
- **CSRF:** not applicable. Login uses an `Authorization` header, not cookies, so another site can't make your browser send it.
- **File uploads:** there are none.
- **Request size:** 1 MB limit (256 KB for app reports), including chunked uploads.
- **Errors:** a catch-all handler returns generic messages; stack traces are never sent to the browser.
- **CORS:** an exact list of allowed sites; only `/api/ingest` (API-key based) accepts any origin.
- **Headers:** HSTS, `X-Content-Type-Options`, `X-Frame-Options`/`frame-ancestors`, `Referrer-Policy`, `Permissions-Policy` and CSP, both in Spring and in `public/_headers`.
- **Payments:**
  - The amount comes from the database, never from the browser.
  - The order must belong to the user.
  - Razorpay's HMAC signature is checked with a constant-time comparison.
- **Webhooks:** alert channels only accept Discord, Slack and Telegram's own addresses, so a webhook can't be pointed at an internal address.
- **Secrets at rest:** webhook links, bot tokens and TOTP secrets are encrypted with AES-256-GCM. App API keys are stored as SHA-256 hashes.
- **Demo account:** every write (POST, PUT, PATCH, DELETE) is refused by `DemoReadOnly`.
- **Frontend packages:** `npm audit`: 0 vulnerabilities.
- **Debug output:** SQL logging (`show-sql`) is off, there's no Spring Boot Actuator, no Swagger, and no DevTools in the build.

---

## Pre-deployment checklist

**Must do before going live**
- [ ] C1: admin only via `AdminBootstrap`; remove admin-at-sign-up; `ADMIN_EMAIL` has no default.
- [ ] H1: `ADMIN_EMAIL` = an address you own; demo email on `.invalid`; no password resets for the demo.
- [ ] C2: on the server `RESET_CODE_IN_RESPONSE=false`, `ALLOW_PRIVATE_TARGETS=false`; property default changed to `false`; start-up guard added.
- [ ] H3: dedicated database user with a strong password (40+ random characters); `ddl-auto=validate` plus Flyway; Postgres not reachable from the internet.
- [ ] H4: Spring Boot upgraded to a supported version; all tests pass.
- [ ] HTTPS only (certificate from your host or Let's Encrypt); `PUBLIC_URL=https://…`; `CORS_ORIGINS=https://your-domain` only.
- [ ] New random `JWT_SECRET` (64+ characters) and `ALERT_SECRET` for production. Never reuse the laptop ones.
- [ ] Razorpay **live** keys only on the server (environment variables); webhook added (M7).
- [ ] SMTP configured (reset codes by email).
- [ ] M1: `server.forward-headers-strategy` set to match your host's proxy.
- [ ] Backups: automatic daily, encrypted, off-site, with one test restore (M6).

**Should do soon after (before real customers)**
- [ ] H2: email verification at sign-up.
- [ ] M2, M3, M4: lockout fix, test-alert limit, per-account caps, sample agent only for active accounts.
- [ ] M8: connect to the IP that was checked; block 100.64/10 and 0/8.
- [ ] L1–L10.
- [ ] A dependency scanner in the build (OWASP dependency-check, `npm audit`).

**Every time you deploy**
- [ ] `run-tests.ps1` green; `npm audit` clean.
- [ ] `git status` shows no `secrets.local.ps1`, `.env`, `backups/` or `*.local` files.
- [ ] Log in as a normal user and confirm `/admin` and `/api/admin/stats` are refused.

---

## Fix status (2026-10-31)

| # | Status | What changed |
|---|---|---|
| C1 | **Fixed** | Sign-up always creates a normal user (`AuthService.signup`). New `auth/AdminBootstrap`: at start-up the `ADMIN_EMAIL` account is made admin only if it exists **and its email is verified**, or is created from `ADMIN_INITIAL_PASSWORD` (16+ characters) on a new server. `app.admin-email` has no default any more. Tests: `AdminBootstrapTest`. Live check: a new sign-up is `user` and gets 403 on `/api/admin/stats`. |
| C2 | **Fixed** | `ALLOW_PRIVATE_TARGETS` now defaults to `false` (`RESET_CODE_IN_RESPONSE` already did). New `security/UnsafeSettingsGuard`: the server refuses to start with either switch on unless `PUBLIC_URL` is a localhost address. Your laptop keeps both on for testing (allowed because it's localhost); SHARE-ONLINE.bat still forces them off. Tests: `UnsafeSettingsGuardTest`. |
| H1 | **Fixed** | `ADMIN_EMAIL=<owner email>` in `secrets.local.ps1`, so the owner's account is now the main admin. The demo account can never get a reset code (checked in `AuthService` and the Admin Console). **You still need to:** demote or delete the old `admin@rootcause.io` account in Admin Console → Users. |
| H2 | **Fixed** (active once SMTP is set) | When the server can send email, sign-up emails a 6-digit code; the account can't sign in until the code is entered (`/api/auth/verify-email`, `/resend`, ticket-based and throttled; the new "Check your email" screen on sign-up and login). A password reset by email also proves ownership. Complimentary Pro and admin promotion only apply to verified accounts. Without SMTP (your laptop) sign-up works as before. The emailed-code path was not tested end to end, because no SMTP server is set up here. |
| H3 | **Fixed** | New database role `rce_app` (not a superuser) with a 40-character random password, which owns only the `rootcause` database; the app and `backup.ps1` use it (`DB_USERNAME`/`DB_PASSWORD`). Flyway migrations (`db/migration/V1__baseline.sql`, `V2__email_verification.sql`); `ddl-auto=validate`, so Hibernate no longer changes tables by itself. **You still need to:** change the `postgres` superuser password (still the old 9-digit one, used by pgAdmin), and set `listen_addresses = 'localhost'`. |
| H4 | **Fixed** | Spring Boot 3.3.5 → **3.5.16** (October 2026), which includes the BCrypt >72-byte fix. All 264 tests pass. Spring Boot 4.x is the next step later (a bigger migration). |
| M1–M8, L1–L10 | Open | Not changed yet; see above. |

### Medium fixes (2026-10-31)

| # | Status | What changed |
|---|---|---|
| M1 | **Fixed** | `server.forward-headers-strategy=native`: the real visitor address and https are taken from `X-Forwarded-*`, but only when the request comes from a trusted proxy (localhost and private networks), so visitors can't fake it. The website's `/api` proxy passes the visitor's address on (`xfwd`), so per-visitor limits work through SHARE-ONLINE links too. |
| M2 | **Fixed** | `LoginThrottle` rewritten: 8 wrong passwords per **account + address** (a stranger can't lock the owner out from elsewhere), 40 per address, 100 per account from everywhere (large spread-out attacks only). Reset and confirmation emails have their own limit (3 per account, 20 per address per hour) and never count as wrong passwords. Sign-ups: 10 per address and 100 in total per 15 minutes. Old entries are cleaned up (fixes L2 too). Tests: `LoginThrottleTest` (6). |
| M3 | **Fixed** | "Send test alert": at most 5 per channel per hour (`429 too_many_tests`). |
| M4 | **Fixed** | Hard cap of 100 services per trial/Pro account (Enterprise and admins unlimited). The sample-data agent only runs for accounts that signed up or signed in during the last 24 hours (and for the demo). Global sign-up cap (M2). Email verification is H2. |
| M5 | **Fixed** | The website's session is an **HttpOnly, SameSite=Strict cookie** limited to `/api` (`Secure` on a real server); the page's scripts can't read it and nothing is stored in localStorage any more (old tokens are cleared). Changes signed in by the cookie must carry `X-Requested-With: rce` (added to every `/api` call by `installApiHeaders`), so other websites can't forge requests. Renewed sessions (password change, sign out everywhere) go into a new cookie, never into the response body. `POST /api/auth/logout` removes it. "Remember me" decides between a persistent and a browser-session cookie. Tests: `SessionCookieIntegrationTest`. Checked in a real browser: `document.cookie` doesn't show the session, logout works, the demo login works. Everyone has to log in once again after this change. |
| M6 | **Fixed** | `backup.ps1` now: pg_dump, then **AES-256 + HMAC encryption** (`backup-crypto.ps1`, key from `BACKUP_SECRET`) into `.rcebak`; the unencrypted dump is deleted; an automatic **restore check** (`restore-backup.ps1 -Check` decrypts and reads every table); an optional off-laptop copy (`BACKUP_COPY_DIR`, e.g. OneDrive); keeps 14. The old plain backup was encrypted too. Tampering is detected. `SCHEDULE-BACKUP.bat` sets up a daily run at 13:00. **You still need to:** save `BACKUP_SECRET` in a password manager, double-click `SCHEDULE-BACKUP.bat` once, and set `BACKUP_COPY_DIR`. |
| M7 | **Fixed** | `POST /api/payments/webhook`: Razorpay's signed `payment.captured` / `order.paid` events mark the order paid (signature with `RAZORPAY_WEBHOOK_SECRET` checked in constant time, amount must match, each payment applied once). Tests: `PaymentWebhookIntegrationTest`. **To use it:** in the Razorpay dashboard, add a webhook to `https://<your-domain>/api/payments/webhook` with those two events and a secret, and put the same secret in `RAZORPAY_WEBHOOK_SECRET`. This only works on a public address. |
| M8 | **Fixed** | DNS answers are kept for 60 seconds (`TargetPolicy.pinDnsAnswers()` at start-up), so the connection right after the check uses the address that was checked (DNS rebinding). Also blocked: `0.0.0.0/8`, `192.0.0.0/24`, `198.18.0.0/15`, `240.0.0.0/4`, and IPv6 addresses that wrap a private IPv4 address (NAT64 `64:ff9b::`, `::a.b.c.d`). (Correction: `100.64.0.0/10` was already blocked.) Port probing of other hosts is now limited by the 100-service cap and the 15-second minimum interval. Tests: `TargetPolicyTest`. |

All 273 backend tests pass; frontend type-check and build are clean. Still open: L1, L3–L10.
