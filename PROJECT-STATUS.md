# ROOT CAUSE ENGINE — full-stack build status (handoff doc)

> Handoff note for a new chat: read this whole file first. I'm a beginner —
> please go step by step and explain terminal/Windows things simply. Then tell
> me the plan for the next step ("signals") before changing anything.

Pure-frontend app → real backend. Decisions: phased ("auth now, data later"),
**Java + Spring Boot**, **PostgreSQL**. User is a beginner; lots of hand-holding
on Windows/terminal mechanics.

**STATUS: all verified working end-to-end on the user's machine.**
- Milestone 1 — real auth (signup/login/JWT/role/me) + password reset: DONE.
- Milestone 2 slice 1 — Services DB migration: DONE (verified).
- Milestone 2 — real website monitoring (actually pings URLs): DONE (verified).
- Built-in service checks — Authentication Service (HTTP) + Database (TCP) made
  live: DONE (verified — Database flipped DEGRADED→HEALTHY on screen).
- Milestone 2 slice 2 — Incidents DB migration: DONE (verified — Incidents page
  shows 8 total / 3 open from PostgreSQL).
- Milestone 2 slice 3 — Signals DB migration: DONE (verified — Recent Signals
  panel on /overview loads 18 seeded signals from PostgreSQL). Package `signals/`
  (SignalEntity table `signals`, columns signal_time/signal_type, Repository, Dto,
  Controller `GET /api/signals?limit=&source=`, Seeder from `seed/signals.json`).
  Frontend: only `signalsApi.ts` swapped. NOTE: `signals-mock.ts` must stay —
  `rootCauseApi.ts`, `services-mock.ts`, `ProductPreview.tsx` still import
  SIGNALS_FIXTURE directly (fix when rootCauseApi is migrated).
- Pricing + Razorpay payments: CODE WRITTEN, compiles — NOT yet tested end-to-end.
  Backend `pricing/` (PlanEntity table `plans`, public `GET /api/plans`, PlanSeeder
  from `seed/plans.json`; prices are in INR: Pro ₹499 = 49900 paise) and
  `payments/` (PaymentEntity table `payments`, RazorpayService, PaymentController:
  `POST /api/payments/order`, `POST /api/payments/verify` (HMAC-SHA256 signature
  check), `GET /api/payments/plan`). Keys come ONLY from env vars
  `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` (use TEST keys; never commit). Without
  them, payments return 503 and everything else works. Current plan = latest PAID
  payment, else "free". Frontend: `plansApi.ts`, `paymentsApi.ts`, `PricingPage.tsx`
  (loads plans, Razorpay Checkout popup). SecurityConfig permits GET /api/plans.
- Core monitoring upgrade (Services): CODE WRITTEN, compiles + tsc passes — NOT yet
  tested in the browser. Backend `catalog/`: new `CheckResultEntity` (table
  `service_checks`, one row per real check, pruned after 30 days by
  MonitorScheduler every 6h) + `CheckResultRepository`; `MonitorService` rewritten
  (probe = network only, `applyIfCurrent` saves in a short tx and drops stale
  results if the monitor was edited/paused/deleted mid-check; uptime30d, p95
  latency and error rate (last 20 checks) are now computed from history);
  `MonitorTarget` validates/normalizes URL or host:port; `ServiceEntity.paused`;
  `ServiceDto` += paused/checkType/trend. New endpoints: `PUT /api/services/{id}`
  (edit name/url/checkType; editing a target resets its history; blank url on a
  built-in demo service = back to demo), `POST /{id}/pause|resume|check`,
  `GET /{id}/checks?limit=`. `POST /api/services` accepts optional checkType
  (HTTP|TCP). Frontend: `MonitorPanel.tsx` (Check now / Pause / Resume / Edit /
  history feed with Went down/Recovered markers), real sparklines on cards
  (demo cards show "Demo"), TCP option in LiveMonitorsPanel, `apiPut` in api.ts.
  The 8 non-wired demo services have no address, so they are "Demo data" until
  the user sets a URL/port via "Set up monitoring". Per-monitor intervals not done.
- Connect-your-app (push API): CODE WRITTEN, compiles + tsc passes — NOT yet tested.
  Free, no third party. A service can get a secret API key (`POST
  /api/services/{id}/ingest-key`, shown once, only SHA-256 hash stored in
  `services.ingest_key_hash`; `DELETE` disconnects). The app then calls PUBLIC
  `POST /api/ingest` with header `X-Api-Key` and optional JSON `{latencyMs,
  p95LatencyMs, requests, errors, windowSeconds, up, signals:[{type,description,
  severity}]}` (empty body = heartbeat). Backend: `IngestController`, `IngestKeys`,
  `MonitorService.applyPush` (stored as a check, so history/uptime/sparklines work;
  error rate + req/s from the app's own counts) and `markStaleIfSilent`
  (MonitorScheduler `detectSilentApps` every 15s: no report for 90s => Down, once).
  Pushed signals go into the `signals` table (shown in Recent Signals, newest
  first). Rate limit: 1 report/second per service. SecurityConfig permits POST
  /api/ingest + open CORS for that path only. POST /api/services accepts
  checkType "PUSH" (no url). Frontend: `ConnectAppPanel.tsx` (generate key, copy,
  PowerShell/curl/Node snippets, disconnect), "Connected app (API key)" option in
  LiveMonitorsPanel, MonitorPanel handles push-only services. Snippets use
  http://localhost:8080/api/ingest (change INGEST_URL in ConnectAppPanel.tsx when
  deployed). Not done: signals table has no size cap/pruning; no DB-credential
  deep check; UI still polls every 15s (no server push).
- Admin login: no preset password — sign up with `admin@rootcause.io` in the
  Work Email field and choose a password (gets ADMIN role automatically).
- NEXT UP: migrate remaining demo data, same pattern — **dependencies** first,
  then logs, metrics, traces, team.

## Project layout
Folder: the project root (`root-cause-engine-phase11`)
- `root-cause-engine/` — React + TypeScript + Vite frontend (localhost:5173).
- `server/` — Spring Boot backend (localhost:8080).

## Backend — `server/`
Spring Boot 3.3.5, Java 21 target, Maven. web/security/data-jpa/validation,
postgresql, jjwt 0.12.6. Package `com.rootcause.server`. `@EnableScheduling` on
ServerApplication.
- `user/`, `security/` (JwtService/JwtAuthFilter/SecurityConfig), `auth/`
  (DTOs/AuthService/AuthController/exceptions), `web/` (HealthController,
  GlobalExceptionHandler), `catalog/` (services + monitoring), `incidents/`.

Endpoints: `/api/health`; `/api/auth/signup|login|me|forgot-password|reset-password`;
`GET/POST /api/services`, `GET/DELETE /api/services/{id}`;
`GET /api/incidents` (+ `?serviceId=`), `GET /api/incidents/{id}`.

**Admin**: `app.admin-email` (admin@rootcause.io) → ADMIN role on signup.

**Config** (`application.properties`): DB `jdbc:postgresql://localhost:5432/rootcause`,
user `postgres`. **The pg password default is baked in —
`spring.datasource.password=${DB_PASSWORD} (no default)` — so DB_PASSWORD env var is
NOT needed.** `ddl-auto=update`, port 8080.

## The migration pattern (how each data domain is moved to the DB)
For each domain: create a JPA `Entity` (a table), a `Repository`, a `Dto`
(matching the TS type exactly), a `Controller` (GET endpoints), and a `Seeder`
(loads `resources/seed/<domain>.json` if the table is empty). Then on the
frontend, swap ONLY the one `services/<domain>Api.ts` file to call the backend
via `apiGet`/`apiGetOrNull` in `lib/api.ts` — hooks, pages, components stay
unchanged because they only import the Api file. This is exactly how Services
and Incidents were done.

## Milestone 2 slice 1: SERVICES — VERIFIED
`catalog/ServiceEntity` (table `services`, slug PK), `ServiceRepository`,
`ServiceDto` (recentActivity as JsonNode), `ServiceController`, `ServiceSeeder`
(`resources/seed/services.json` = 10 old mock services). Frontend: `servicesApi.ts`
+ `api.ts` changed. Seed ids: api-gateway, authentication-service, checkout-api,
payment-service, **postgres-primary (name "Database")**, user-service,
notification-service, inventory-service, order-service, background-worker.

## Milestone 2 slice 2: INCIDENTS — VERIFIED
Read-only (no create/delete). Package `incidents/`: `IncidentEntity`
(table `incidents`, id = "INC-4471" as PK), `IncidentRepository`, `IncidentDto`
(matches TS `Incident` in `types/overview.ts`; resolvedAt null when open),
`IncidentController` (GET all + `?serviceId=` + GET /{id}), `IncidentSeeder`
(`resources/seed/incidents.json` = 8 old mock incidents). Frontend: ONLY
`services/incidentsApi.ts` swapped. Incident page shows "8 total, 3 still open".

## REAL WEBSITE MONITORING — VERIFIED
Backend pings real URLs every 15s (java.net.http HttpClient GET, 8s timeout),
records real latency, up/down (2xx/3xx=up), uptime% (up/check counts).
`catalog/`: `ServiceEntity` += health_check_url, last_checked_at, check_count,
up_count, check_type, builtin, isMonitored(). `MonitorService` (HTTP + TCP
checks), `MonitorScheduler` (@Scheduled 15s), `MonitorRequest`.
`ServiceController` += POST (add monitor) + DELETE (non-builtin only).
`ServiceDto` += monitored/builtin/healthCheckUrl/lastCheckedAt. Frontend:
`api.ts` apiPost/apiDelete; `servicesApi` addMonitoredService/deleteService;
`types/service.ts` optional fields; `LiveMonitorsPanel.tsx` (add-site form);
`ServicesPage.tsx` 15s auto-refresh. Verified: Google/Ovid HEALTHY, indinite.uk DOWN.

## Built-in service checks (auth + DB made real) — VERIFIED
- **Authentication Service** → HTTP check of our own backend
  `http://localhost:8080/api/health`.
- **Database** → TCP port check of PostgreSQL `tcp://localhost:5432` (Postgres
  doesn't speak HTTP).
`NEW catalog/BuiltinServiceConfigurer` (@Order(2), @Transactional
CommandLineRunner): on each startup marks the 10 seed ids builtin=true and wires
auth/db health checks if not already set. `ServiceSeeder` is @Order(1). The other
8 demo cards stay static (fixed text, e.g. Checkout API always DOWN).
NOTE: the DB check is a bare TCP connect (proves Postgres is accepting
connections), not a `SELECT 1` query — localhost latency reads ~0ms.

## IMPORTANT lesson already learned
Adding a NOT NULL column to an already-populated table via ddl-auto FAILS unless
it has a DB default. Fix used on check_count/up_count/check_type/builtin:
`columnDefinition = "... not null default <value>"`. Do the same for any new
NOT NULL column on an existing table.

## ROADMAP (agreed with user; resume project, everything free, LAUNCH/hosting LAST)
User wants ALL of it built (nothing dropped), launch only later. Order:
1. [CODE DONE + unit-tested, not yet tried in browser] Incidents auto-created from real outages
2. [CODE DONE + tested, not yet tried in browser] Connect forms: "I have a website" (frontend,
   backend, server, database fields) and "I have an app" (app key + backend, server, database)
   -> creates linked services + dependency chain
3. [CODE DONE + 39 tests, not yet tried in browser — see "STEP 3" section] Automatic root-cause finding (rule-based: dependency chain + failure ordering/timing);
   3b. suggested fixes (quick/temporary + proper/permanent) with confidence + honest disclaimer
   wording: "Possible fix (not guaranteed)" + footer "Suggestions are generated automatically ...
   not guaranteed to be correct. Always review before making changes."; never auto-run fixes
4. [CODE DONE + tested, not yet tried with a real Discord/Telegram — see "STEP 4"] Alerts (Discord/Telegram webhook free, or email) with cause in message
5. Server CPU/memory (small agent)  6. DB health via customer's backend (no DB password held)
7. Logs  8. Tracing  9. Metrics/Dependencies/Root Cause pages -> real data, then DELETE the
   leftover sample services/incidents  10. Payments (Razorpay test, code already written)
11. Live updates (no 15s wait)  12. Security cleanup (move DB password + JWT secret out of
   application.properties BEFORE any GitHub push), README, break-on-purpose demo app, demo video
13. Launch (hosting + domain) — later, user has no budget now.

## STEP 4: ALERTS — CODE DONE, 194 backend tests pass (53 new), vite build OK, NOT yet tried against a real Discord/Telegram/SMTP
Package `alerts/`. Channels: Discord webhook (only https discord.com/discordapp.com `/api/webhooks/<id>/<token>` accepted), Telegram bot
(`botToken|chatId`, posts to fixed api.telegram.org), Email (OFF unless env SMTP_HOST/SMTP_PORT/SMTP_USERNAME/SMTP_PASSWORD/SMTP_FROM set;
built manually from `app.mail.*`, spring-boot-starter-mail added to pom). No arbitrary-URL fetching (SSRF-safe). Secrets (webhook link / token /
address) encrypted at rest with AES-256-GCM (`SecretBox`, key from `ALERT_SECRET`, dev default in application.properties — CHANGE for real use;
changing it makes saved channels unreadable); only a masked `target_hint` is stored readable/returned. Tables `alert_channels`, `alert_log`.
`AlertDispatcher` (scheduled every 10s, first run after 30s; `runOnce(now)` public for tests) POLLS incidents so it is restart-safe:
OPENED = auto incident >=20s old (chain settled) and <15 min old with no log row; incidents naming the same cause (via DiagnosisService) are ONE
alert (`AlertPlanner.group`: the cause's own incident is primary, others logged COVERED); `sentRecently` (5 min, per channel+service) -> THROTTLED;
FAILED sends are logged and NOT retried; RESOLVED sent only for incidents that were SENT and whose description contains "Recovered after"
(removed/reset monitors are not announced as recoveries). `AlertMessages` text: "🔴 <title> (INC-x) / Likely cause: ... (high confidence, a best
guess) / Also affected / Started / Try first: <quick fix> (possible fix, not guaranteed) / Open: <PUBLIC_URL>/incidents/INC-x"; Discord
messages cannot ping @everyone (`allowed_mentions.parse=[]`). API `/api/alerts/{config,channels,channels/{id},channels/{id}/test,history}`:
any logged-in user may add; change/delete = creator or admin. Frontend: sidebar "Alerts" (/alerts) `AlertsPage` (channels, add form with
how-to steps, Send test, on/off, remove, recent alerts, "how alerts work"), getting-started step 5, docs/FAQ/home/product/legal updated.
`secrets.local.ps1.example` documents ALERT_SECRET + SMTP. `PUBLIC_URL` (default http://localhost:5173) sets the link in messages.
Tests: AlertLogicTest(18), AlertSendersTest(10), SecretBoxTest(7), RealHttpDeliveryTest(3, real HTTP client -> local server),
AlertApiIntegrationTest(15: three incidents -> ONE message naming the database, no repeats, recovery, throttle, disabled, too old/young, failed
send, secrets encrypted+never returned, permissions, validation).
Not done: alert rules per service/severity, quiet hours, retry of failed sends, SMS, Slack.

## STEP 3: AUTOMATIC ROOT CAUSE + SUGGESTED FIXES — CODE DONE, 141 backend tests pass (39 new), vite build OK, NOT yet tried in browser
Package `diagnosis/` (backend). PURE engine `DiagnosisEngine.diagnose(IncidentRef, nodes, links, now, zone)` -> `Diagnosis`:
1) failing = connected parts with an outage overlapping [incident.start-10min, end+2min (or now)]; outage = run of >=2 failed checks for
pulled services, >=1 for push-only (`Outages.find`); 2) cluster = failing parts joined to the incident's service through links between
FAILING parts (a healthy part in the middle shields what's below it); 3) roots = cluster parts with no failing direct dependency;
4) per root: score 50; +20..30 if dependents failed AFTER it (30s tolerance), -20 if some failed BEFORE; +10 if it failed earliest;
+5 database/server; -15 if a dependency is not connected (can't be ruled out); no failing dependents + healthy dependencies => 55 + 10 per
healthy dependency (max 75) "the problem is inside X itself"; -10 if nothing known about its dependencies; clamped 10..95; high>=75,
medium>=50, else low; "slowing down before failure" noted if latency in the 5 min before > 3x the prior 30 min and > 200 ms.
State: found / limited (no chain or confidence<50) / unclear (no history in window) / healthy / sample (seeded incidents).
`SuggestionLibrary`: per failure kind (DATABASE_DOWN, SERVER_UNREACHABLE, BACKEND_DOWN, WEBSITE_DOWN, APP_SILENT, APP_ERRORS, PORT_DOWN,
GENERIC) a quick fix (temporary), proper fix (permanent) and checklist, example commands (test asserts none destructive), + slowdown extras
+ "connect what can't be ruled out". Wording per user: "Possible fix (not guaranteed)..." next to fixes, confidence label, footer disclaimer
("generated automatically ... not guaranteed to be correct. Always review ..."); the app NEVER runs anything.
`DiagnosisService` reads checks (`findByServiceIdAndCheckedAtAfterOrderByCheckedAtAsc`, max 5000/service, from start-40min), links, services;
computed ON DEMAND (works for resolved incidents). API: `GET /api/incidents/{id}/diagnosis`, `GET /api/services/{id}/diagnosis` (open incident
analysis, else current outage analysis, else "healthy"). Frontend: `DiagnosisPanel` on IncidentDetailPage (headline, confidence pill, "What we
saw", fixes in collapsible blocks with copy buttons, also affected, timeline, disclaimer; refreshes every 30s while open),
`ServiceIncidentBanner` shows the likely cause + "See why", `useProjectCauses` + ChainDiagram `causeIds` => project card line + red "Likely cause"
tag on the part. Times in the text are SERVER-local clock times. Public pages updated (home/product/docs/FAQ/terms: root cause is now "Live";
docs has a "Root cause analysis" section).
BREAK-ON-PURPOSE DEMO: `demo/demo-shop.js` (Node, no deps) + `START-DEMO.bat`: website :9001 needs backend :9002/health needs database port
:9003 (REAL dependency), control page http://localhost:9000 with Stop/Start buttons. In the app connect: website `http://localhost:9001`
(type the http://), backend `http://localhost:9002/health`, server `localhost:9000`, database `localhost` port `9003`.
Tests: DiagnosisEngineTest(21), SuggestionLibraryTest(10, incl. outage finder), DiagnosisApiIntegrationTest(8: chain history written to the real DB,
API names the database "high", rolled back).
Not done: using deploy events/signals in the analysis, alert messages (roadmap step 4), editing/learning from past incidents.

## SERVICES + HOME PAGE BATCH ("do everything" from my suggestion list) — CODE DONE, 102 backend tests pass, vite build OK, NOT yet tried in browser
Services page (frontend `components/services/`): `ProjectsPanel` (one card per project: overall status, `ChainDiagram`
boxes+lines colored by live status, "Add a part", public status page switch + copyable link), `ChainDiagram` (also inside
ConnectionsPanel), `ServiceIncidentBanner` (open auto incident strip with link), `ServiceHistoryChart` (response-time line,
failed checks in red, up/down bars, avg/fastest/slowest), filters (connected/not + by project), `GettingStartedPanel`
(self-ticking 4-step checklist, dismissible via localStorage), post-signup welcome banner (`/services?welcome=1`).
Hooks: `useServiceLinks`, `useStatusPages`. LiveMonitorsPanel list now shows only services WITHOUT a project.
Backend: `POST /api/projects/{name}/parts` (ProjectService.addPart: one part per kind, re-links chain, a new backend
removes the shortcut top->database/server); per-service settings on ServiceEntity: `check_interval_seconds` (15,30,60,300,
600,1800; scheduler `isDue` skips services between ticks), `expected_status` (exact code that means up), `keyword` (page must
contain; reads max 512KB) — validated by `MonitorSettings`, applied by `MonitorService.evaluateHttp`/`probe(...)`; PUT
/api/services/{id} accepts checkIntervalSeconds/expectedStatus(0 clears)/keyword("" clears). Public status pages: package
`statuspage/` (`StatusPageEntity` table `status_pages`, `StatusPageController`: GET /api/status-pages, PUT
/api/status-pages/{project} {enabled}, PUBLIC GET /api/public/status/{slug} -> project, overall, parts by KIND with uptime,
30-day auto incidents (title/status/times only); never URLs/hosts/keys/descriptions; 404 if off/unknown). Frontend route
`/status/:slug` (`PublicStatusPage`, no nav, refreshes 30s). SecurityConfig permits GET /api/public/**.
Home/marketing: honest rewrite of `MarketingHomePage` (Live vs Coming-soon badges, `CauseIllustration` animated
labeled-illustration, security section, roadmap, built-with strip, "preview uses sample data" caption); `ProductPage` no longer
calls the private services API for visitors, features marked Live/Coming soon; NEW `/docs` (`DocsPage`: quick start, connect
website/app, full ingest API reference + PowerShell/curl/Node snippets, incident rules, status pages), `/privacy` + `/terms`
(`LegalPage`, plain-language), `ResourcesPage` FAQ rewritten honestly, footer + nav links (Docs, Legal) and honest footer line,
`RouteTitle` sets browser tab titles per route.
Tests added: MonitorSettingsTest(16), MonitorHttpProbeTest(7, real local HTTP server), StatusRulesTest(7),
StatusPageApiIntegrationTest(8, incl. "public data never reveals host/port/keys/ids"), +4 in ProjectApiIntegrationTest.
NOT built from the list: a screen-recorded demo video (can't record), the "break on purpose" demo app (do with roadmap step 3),
mobile-layout visual check (no browser run yet).

## ADMIN CONSOLE (user asked "make an admin page and add functions yourself") — CODE DONE, 60 tests pass
The old `/admin` page was just a monitoring view with sample panels (no admin functions). Replaced by a
real console at `/admin` (route guard `RequireAdmin`; sidebar "Admin Console"), 4 tabs:
Overview (real stats: users/admins, services connected vs not, projects, links, open+auto incidents,
checks stored, signals; system: backend/DB status, uptime, Java; maintenance: "Run all checks now",
"Clean up old history"), Users (promote/demote, one-time password reset code since no email, delete),
Projects (all website/app setups with part statuses, delete a whole project), Audit log.
Backend package `admin/`: `AdminController` (`/api/admin/*`: stats, users, users/{id}/role, users/{id}
DELETE, users/{id}/reset-code, projects GET + DELETE ?name=, maintenance/prune, maintenance/check-all,
audit), `AuditLogEntity` (table `audit_log`) + repo + `AuditService`, `AdminRules` (pure safety rules:
can't change/delete yourself or the main admin (app.admin-email), always >= 1 admin).
SecurityConfig: `/api/admin/**` -> `hasRole("ADMIN")` (403 for users, 401 anonymous) — enforced on the
SERVER. UserRepository.countByRole, IncidentRepository.countBySource*. Frontend: `adminApi.ts`,
`components/admin/Admin{Overview,Users,Projects,Audit}Panel.tsx`, new `AdminDashboardPage.tsx`.
Old mock-based admin panels (TeamManagementPanel etc.) are no longer used by the page (files remain).
Tests: AdminRulesTest(11), AdminApiIntegrationTest(11, rolled back; includes "ordinary user gets 403
on every admin route"). A promoted user must log out/in to see the Admin nav (role is read at login).
Not done: signup-approval, per-user project ownership (all projects are shared), banning, email.

## Step 2 detail: website/app connect forms + dependency chain (CODE DONE, 38 tests pass)
STATUS: roadmap step 2 built; automated tests pass incl. an end-to-end API test; NOT yet tried
in the browser by the user.
Backend (`catalog/`): `ServiceLinkEntity` (table `service_links`, from_service_id DEPENDS ON
to_service_id, unique pair), `ServiceLinkRepository`, `ServiceLinkController` (GET/POST/DELETE
`/api/service-links`; refuses self-links, duplicates and loops via `LinkRules.wouldCreateCycle`);
`ServiceEntity` += `project`, `role` (frontend|app|backend|server|database), exposed in
ServiceDto; `ServiceFactory` (shared new-service builder); `ProjectChain` (pure chain rules:
top(frontend|app) -> backend, else database, else server; backend -> database; backend ->
server); `ProjectService` (validates input, probes all checkable parts IN PARALLEL outside the
DB transaction, then saves services + links in ONE transaction via TransactionTemplate);
`ProjectController` `POST /api/projects` {kind: website|app, name, frontendUrl?, backendUrl?,
serverAddress? (host:port), dbHost?, dbPort?, dbType?} -> {services, links, appServiceId,
appKey}. Part names "<Project> Website|App|Backend|Server|Database". App part is push-only
(API key shown once). Deleting a service also deletes its links.
Frontend: `AddMonitorWizard` is now ONLY two cards, "I have a website" / "I have an app" (user
asked to remove the old three single-item options: connecting one thing = same form with one field
filled; old single flow code deleted, `addMonitoredService` API fn kept but unused) -> `ProjectConnectForm.tsx` (one field per part, result
screen with per-part first-check result, chain lines "A -> B means A depends on B", app key box,
test heartbeat, waiting indicator); `ConnectionsPanel.tsx` on the Services page (depends on /
depended on by, add/remove link, loop errors shown); `projectsApi.ts`, `serviceLinksApi.ts`,
`dbPresets.ts`. Dependencies PAGE is still mock (migrate in roadmap step 9).
Tests: ProjectChainTest(7), LinkRulesTest(6), ProjectServiceValidationTest(8),
ProjectApiIntegrationTest(5, @SpringBootTest + MockMvc, rolled back, needs PostgreSQL running),
IncidentServiceTest(12). NOTE Mockito can't mock concrete classes on this JDK 26 (only interfaces).
Also fixed: `check_type` and `incidents.source` used `columnDefinition="varchar(16) not null
default ..."` which made Hibernate log an invalid ALTER on every startup; now `@ColumnDefault`.
Not done: edit an existing project's parts, delete a whole project at once, per-part roles shown
as tags on cards, health-endpoint auto-detection.

## Step 1 detail: automatic incidents (package `incidents/`)
`IncidentService.onCheck` is called from `MonitorService.apply` after every recorded check.
Opens ONE incident per service (severity critical, impact High, workflow Investigating, title
"<name> is down", id INC-4501+, negative displayOrder so it lists first, source "auto") after 2
consecutive failed checks for services WE check (HTTP/TCP) or after 1 failure for push-only
apps (incl. the 90s silence detection). Resolves after 2 good checks (1 for push), appending
"Recovered after N minutes." Also resolved on: monitor deleted, target changed/reset
(`resetMeasurements`), app disconnected (revoke key). Pause leaves an open incident open.
`IncidentEntity.source` column ("sample" default for old rows, "auto" for real); IncidentDto
has `source`. Frontend: IncidentsPage hides sample incidents by default (checkbox "Also show N
sample incidents"), auto-refreshes every 15s, row tag "Sample", friendly empty state. Other
pages that use `useIncidents` (Home, Topbar, Root Cause, Admin) still receive sample + real.
Unit test: `server/src/test/java/.../incidents/IncidentServiceTest.java` (12 tests, pass; run
with `.\mvnw test "-Dtest=IncidentServiceTest"`). Not done: warning-level (degraded) incidents,
manual status changes, incident timeline.

## ONE-CLICK START (preferred way to run)
In the project folder: double-click **START.bat** (runs `start-all.ps1`): checks/starts
PostgreSQL (may need "Run as administrator" if the service is stopped), frees ports
8080/5173, clears DB_PASSWORD, sets JAVA_HOME, opens BACKEND + FRONTEND windows,
waits for `/api/health` and :5173, opens the browser. **STOP.bat** stops both.
Optional private settings (Razorpay keys): copy `secrets.local.ps1.example` to
`secrets.local.ps1` and fill it in (loaded automatically; never share it).
The manual steps below still work and explain what the script does.

## Add-monitor wizard (Services page > Live monitors) — CODE WRITTEN, compiles, NOT yet tested
`AddMonitorWizard.tsx`: pick Website / Database or server (presets: PostgreSQL 5432,
MySQL 3306, MongoDB 27017, Redis 6379, SQL Server 1433, other) / My own app; type name +
address; it auto-creates the monitor and runs the first real check (shows result), or
for an app generates the API key, shows `ApiKeyBox` (shared with ConnectAppPanel), polls
every 3s for the first report and has a "Send a test heartbeat" button
(`POST /api/services/{id}/test-report`, heartbeat only, no fake numbers).
ConnectAppPanel also got "Send test heartbeat".

## Verified working (user's screenshots, 2026-10-15)
Push API end-to-end: key generated, PowerShell report accepted (status healthy), history
showed Up -> silent 90s => WENT DOWN -> 60% error report => Down -> heartbeat => RECOVERED,
uptime 60% (3/5) correct. Wizard + START.bat worked. Bug found and fixed after: clearing a
demo service's target left it "unknown"/zeros -> `DemoDefaults` restores original seed
numbers on clear, and BuiltinServiceConfigurer heals already-blank demo rows at startup.
Simple list now shows Paused/Demo tags (paused services show UNKNOWN status on purpose).
Test leftovers in the user's DB: postgres-primary and payment-service were left PAUSED
(payment-service also has https://indinite.uk/ attached) — click Resume / clear target.

## Services page: all service slots stay, but NO sample data (user's explicit wish)
USER CLARIFIED: "remove the sample DATA, not the sample FUNCTION" — every service slot
(Checkout API, Payment Service, User Service, ...) stays visible on the Services page, but an
unconnected one shows "Not connected" with no numbers, and can be connected to a real website /
port (Monitoring panel > Set up monitoring) or an app (Connect your app). Do NOT hide services.
How: `ServiceDto.from` returns neutral values (status unknown, zeros, no activity, no last
incident) for any service that is neither pull-monitored nor push-enabled — the old sample
numbers may still sit in the DB (for the still-mock Dependencies/Root Cause/Traces/Metrics/Home
pages) but are never sent out by /api/services. Frontend: `serviceStatusLabel` ("Not connected"),
summary header has a "Not connected" count and "Nothing connected" overall state, cards show
"Nothing connected yet", detail panel hides the stat grid, Investigate and Last incident for
unconnected services. Also removed from Services: the dependency Focus map (dependencies are
sample) and made-up throughput (shows "—" unless the app reports requests). Authentication
Service / Database sample leftovers (request rate, activity, incident date) are cleared at
startup by `DemoDefaults.clearSampleExtras`. The old "restore demo numbers on clear" code was
removed. Clearing a target now just makes the service "Not connected". Other pages (Overview/
Home etc.) are still sample and are not changed. Test leftovers in user's DB: authentication-
service, payment-service (still points at indinite.uk) and postgres-primary were left PAUSED.

## Build/run on THIS Windows machine (important)
- **JDK: Oracle Java 26** → Byte Buddy crash → already fixed in `pom.xml`:
  `<jvmArguments>-Dnet.bytebuddy.experimental=true</jvmArguments>`.
- **Maven NOT installed** → Maven Wrapper (mvnw) is used. Bridge can't write
  `.mvn/`; `.mvn\wrapper\maven-wrapper.properties` was created by hand
  (Maven 3.9.9 / wrapper 3.3.2). Re-create if lost.
- **PostgreSQL 18.6** (EDB). DB `rootcause`. Service `postgresql-x64-18` must be
  Running (does NOT always auto-start after reboot). Check `Get-Service *postgres*`.
- **JAVA_HOME** not permanent; set per terminal:
  `$env:JAVA_HOME = (java -XshowSettings:properties -version 2>&1 | Select-String '^\s*java\.home').Line.Split('=')[1].Trim()`
- **DB_PASSWORD**: not needed (baked in). A stale/wrong DB_PASSWORD env var
  OVERRIDES the baked default and breaks the DB connection — clear it with
  `Remove-Item Env:DB_PASSWORD`.
- **Run backend FROM `server/`**: `cd ...\server`, set JAVA_HOME, `.\mvnw
  spring-boot:run`. RESTART (Ctrl+C + re-run) after any backend change.
- **Port 8080 in use** = old backend still running; kill:
  `Get-NetTCPConnection -LocalPort 8080 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }`
- **Run frontend**: `cd root-cause-engine`, `npm run dev` → localhost:5173.
  Vite hot-reloads (no restart for .ts/.tsx changes).
- **Full startup** = two terminals: (1) backend as above; (2) frontend as above.

## Frontend data domains still on mock data (to migrate next, same pattern)
signals, dependencies, logs, metrics, traces, team.
- Mock files: `src/data/` → signals-mock, dependencies-mock, logs-mock,
  metrics-mock, traces-mock, team-mock (also overview-mock, rootcause-mock).
- Api files to swap: `src/services/` → signalsApi, logsApi, metricsApi,
  tracesApi, dependenciesApi, rootCauseApi.
- Hooks: useSignals, useLogs, useMetrics, useTraces, useDependencies,
  useInvestigation(s).
- Types live in `src/types/` (e.g. overview.ts holds Signal; log.ts, metrics.ts,
  trace.ts, dependency.ts, investigation.ts, status.ts).

## Remaining hardening (not blocking)
Real JWT secret; ddl-auto=validate + Flyway; email delivery for reset; JWT
revocation on password change; make JAVA_HOME permanent + Postgres startup
Automatic; monitor history/events feed; optional: upgrade DB check from
TCP-connect to `SELECT 1`.

---

## Autonomous QA + security cleanup pass (2026-10-22)

- Browser-checked: all public pages load (no console errors besides the expected 404 for a missing status page); sign-up works and lands on Services; incident detail shows the automatic diagnosis with quick/proper fixes and the "not guaranteed" wording; alert channel validation rejects bad/internal links. Test account was created and deleted.
- Security: `application.properties` no longer contains the DB password, JWT secret or alert secret. They are read from environment variables, loaded by `START.bat` from the git-ignored `secrets.local.ps1` (already created for this machine with generated JWT/alert secrets; template: `secrets.local.ps1.example`). Added root `.gitignore`. Old login tokens were invalidated by the new JWT secret (log in again).
- New: `run-tests.ps1` (runs the backend tests with secrets loaded), root `README.md` (architecture, live vs coming soon, run steps, demo script).
- Tests: 194 passing, 0 failures. START.bat verified after the change.
- Still to do: roadmap steps 5-9 (server metrics agent, DB health via backend, logs, tracing, real Metrics/Dependencies/Root Cause pages), 10 (needs Razorpay test keys), 11 (live updates), demo video, launch.

## Steps 5-7 done (2026-10-22)
- 5 Server metrics: `agent/server-agent.js` (Node, no packages) posts cpuPercent/memoryPercent/diskPercent to `/api/ingest` every 30s; stored on `services` (cpu_percent, memory_percent, disk_percent, metrics_at); shown as "Machine load" bars in the Connect panel. Verified live. Not yet used as a root-cause signal.
- 6 Database health: no new code needed; the database service is connected as an app and the customer's backend reports `{up, latencyMs}` (snippet in Docs, "Database health").
- 7 Logs: ingest accepts `logs:[{level,message}]` (max 20/report, 1000 chars), table `app_logs`, `GET /api/services/{id}/logs?level=`, `LogsPanel` on Services, 7-day pruning. Verified live.
- Home/Product/Legal pages updated (metrics + logs Live, traces still Coming soon).
- Tests: 200 passing.
- Remaining: 8 tracing, 9 make Metrics/Dependencies/Root Cause pages real + delete sample data, 10 Razorpay (needs user's test keys), 11 live updates, demo video, launch.

## Steps 8, 9, 11 done (2026-10-22)
- 9 Real pages: Metrics (machine load from agent samples table `machine_samples` via `GET /api/metrics/machine`; service latency/failed-check % from real checks), Dependencies (real service links), Logs (`GET /api/logs`), Root Cause (real incidents + DiagnosisPanel). Network gauge and throughput hidden (not measured). `data/*-mock.ts` remain only for the Overview page and sample incidents.
- 8 Tracing: ingest accepts `traces`; table `traces`; `GET /api/traces`; span `service` matched to connected service by id or name; Traces page real, Export JSON works.
- 11 Live updates: `GET /api/events` (SSE) pushes "change" after each check round and each ingest; frontend `lib/liveEvents.ts` + `useLiveChange` (Services and Incidents pages). 15s timers kept as fallback.
- Tests: 205 passing. Browser-verified all pages and the live stream; test data/accounts removed.
- Still open: 10 Razorpay (needs the user's test keys), Overview page + sample services/incidents still mock (delete when ready), demo video, hosting/domain/launch, use CPU/memory in root-cause rules.

## Final cleanup pass (2026-10-22)
- CPU/memory is now a root-cause signal: `DiagnosisEngine.Node` has peakCpuPct/peakMemoryPct (max machine reading from 10 min before the incident to 2 min after it ends, from `machine_samples`). >=90% adds evidence, +10 confidence, and "Free up the machine" suggestions. Test added.
- Sample data removed: `IncidentSeeder`/`SignalSeeder` deleted; `cleanup/SampleDataCleaner` removes old sample incidents/signals at startup. Overview "throughput" no longer shows leftover demo request rates (rate only for apps that report counts).
- Tests: 206 pass (1 skipped: the sample-incident test, since none exist now).
- Open: Razorpay test (user has keys tomorrow: put them in secrets.local.ps1), demo video (user must record), hosting/domain/launch. Login page has a disabled "Continue with Google" button (cosmetic).

## "Professional features" pass (2026-10-22)
- **Private workspaces (security fix):** before this, every account shared one workspace (a stranger could see/pause/delete your monitors). Now `services.owner` = account email; `security/Tenancy` gives the signed-in owner; `ServiceRepository.findOwned/findAllOwned/ownedIds/findOwnedProject` scope every controller (services, links, projects, incidents, diagnosis, signals, logs, traces, machine metrics, status pages, alert channels + history). Other accounts' data returns 404. Alerts only go to the owner's channels. Project names stay globally unique ("That project name is already taken"). Admin "delete user" now deletes that account's services and channels.
- Existing data: `cleanup/OwnershipMigrator` gave all 11 old services to `LEGACY_OWNER_EMAIL` = <owner email> (set in secrets.local.ps1). If that's the wrong account, change it in the DB: `update services set owner='other@email' where owner='<owner email>';`
- **Incident response:** "I'm on it" (acknowledge, records who + how fast), notes, and "Download incident report" (Markdown postmortem draft from incident + analysis + notes; `diagnosis/PostmortemWriter`).
- **HTTPS certificate tracking:** every https check records expiry + issuer; Services > Reliability shows it; `alerts/CertificateWatcher` warns (signal + alert channels) at 14 days, 3 days, expired — once each.
- **Uptime goals (SLO):** pick 99%–99.99% per service; shows the 30-day downtime budget left.
- **Slack alerts:** hooks.slack.com webhooks only (`SlackSender`, validator).
- Tests: 215 passing (1 skipped). Browser-verified with two throwaway accounts (isolation, ack, notes, report, goal, certificate); test data deleted.

## Deep bug hunt (2026-10-23)
Method: 1000-case randomized tests of every algorithm (`*FuzzTest`), 1000 simultaneous incident openings, a 1500-request hostile API fuzz with two accounts (scratch script, not in the repo), edge-case probes, a sweep of all 25 pages at 1280px and 375px, and a code audit.
Faults found and fixed:
1. Root-cause engine crashed when failing parts depended on each other in a loop -> picks the first to fail, says so (DiagnosisFuzzTest).
2. Two incidents opened at the same moment could get the same INC number (second overwrote the first) -> numbers reserved in memory (IncidentServiceTest, 1000 concurrent).
3. Every error was returned as 401 "not logged in" (Spring's /error page was blocked) -> /error permitted + full GlobalExceptionHandler (400/405/413/415/429/500 with clean messages).
4. No length limits: long names crashed saves -> limits on names (100), company (100), email (254), password (8-64), addresses (500).
5. Emoji could be cut in half when shortening text -> `web/Text.cut` everywhere.
6. Lower-casing depended on the PC language (Turkish "ADMIN" -> "admın") -> Locale.ROOT everywhere.
7. SECURITY: "Forgot password" returned the reset code to anyone and said whether the email exists -> code goes only to the inbox (or is shown on screen only when RESET_CODE_IN_RESPONSE=true, local only); same answer for unknown emails.
8. SECURITY: unlimited password guessing -> LoginThrottle (8 wrong per account / 40 per address per 15 min -> 429); unknown emails take as long as wrong passwords.
9. SECURITY: monitors could probe the server's internal network / cloud metadata -> TargetPolicy: 169.254.x.x always refused; private ranges refused when ALLOW_PRIVATE_TARGETS=false (set false when hosting); redirects are checked hop by hop.
10. Huge requests could exhaust memory -> RequestSizeLimitFilter (ingest 256 KB, others 1 MB -> 413).
11. Deleting a service left its incidents/logs/traces/readings behind -> cleanup/ServiceDataCleaner (also used by admin deletes).
12. Pages reloaded twice (live updates + timer) -> timer skipped while live updates flow.
Results: 243 backend tests pass (1 skipped); page sweep clean at both widths; API fuzz: no 5xx except expected "payments not configured", no cross-account access. Test accounts/data deleted.

### Before hosting for other people (checklist)
- In secrets: RESET_CODE_IN_RESPONSE=false, ALLOW_PRIVATE_TARGETS=false, real SMTP_* (so reset codes can be emailed), long random JWT_SECRET/ALERT_SECRET.
- Create the ADMIN_EMAIL account yourself first (signing up with that email grants admin; there is no email verification yet).

## Security hardening (2026-10-23)
- Real "Account & security" page replaces the fake Settings page (which showed made-up Slack/PagerDuty "connected" and a fake region): profile + last sign-in, change password, two-step login (QR via `qrcode` package, 10 recovery codes), sign out everywhere, download my data, delete my account.
- Backend: `auth/Totp` (RFC 6238, test vectors pass), `TwoStepService`, `AccountController` (/api/account/*), two-step login (`/api/auth/login` returns a 5-minute ticket; `/api/auth/login/two-step`), token version claim `tv` (password change / sign out everywhere invalidates old tokens), reset codes stored as SHA-256, `PasswordPolicy` (common list + Have I Been Pwned k-anonymity, fail-open, disabled in tests via surefire), sign-up limit per network, `cleanup/AccountDeletion` shared with admin.
- Headers: API CSP/frame-ancestors none/no-referrer/HSTS/Permissions-Policy; website: dev/preview headers + strict CSP meta in production build + `public/_headers` for Cloudflare Pages/Netlify. Verified: 0 CSP violations across 10 pages of the production build, QR works under CSP.
- Login page: "Remember me" now real (session-only storage when off); removed the dead "Continue with Google" button.
- `npm audit fix`: Vite 8.2.2 -> 8.3.5 (2 high dev-server advisories) -> 0 vulnerabilities.
- BACKUP.bat / backup.ps1 (pg_dump, keeps newest 14, backups/ is git-ignored). Tested.
- CORS default also allows http://localhost:4173 (vite preview of the production build).
- Tests: 254 passing (1 skipped). Live check: "Summer2020!" refused (21,535 leaks).

## Track this computer (2026-10-23)
- Metrics page "Track this computer" button (`components/metrics/TrackThisComputer.tsx`): creates a push service (default name "My Laptop") + API key, shows the key once and the next step.
- TRACK-THIS-PC.bat -> `agent/track-this-pc.ps1`: asks for the key once, stores it in `agent/agent-key.local` (git-ignored via *.local), runs the agent against http://localhost:8080 (override with RCE_URL). `TRACK-THIS-PC.bat new` replaces the key.
- Agent: first report now waits 2 s so CPU isn't reported as 0%.
- Metrics page now refreshes its service list on live updates (the new machine appeared with an empty picker before).
- Verified on this laptop (the development laptop): CPU ~7%, memory ~55%, disk ~79% charted live; test account deleted.
- Note: a tracked laptop that stops reporting (window closed / sleep) counts as down after 90 s and opens an incident, like a server.

## Client-ready: agent downloads + plan limits (2026-10-23)
- Metrics "Track a computer" (`components/metrics/TrackThisComputer.tsx` + `lib/agentDownloads.ts`): creates a push machine + key, then builds a personal agent in the browser with the key and the server address (`VITE_API_ORIGIN` or the site's own origin) built in:
  - Windows: `rce-agent-<name>.bat` with embedded PowerShell (CIM counters; no Node), optional "keep running" install to %LOCALAPPDATA%\RootCauseEngine + Startup .vbs (hidden), `rce-agent.bat remove` uninstalls (stop flag). Tested: reports arrive; remove stops it.
  - Linux/macOS: `rce-agent-<name>.js` (Node 18.15+), from `root-cause-engine/public/downloads/rce-agent.js` (moved from agent/server-agent.js; served by the website). Tested end to end as a client.
  - "This computer (developer)" tab only on localhost: TRACK-THIS-PC.bat.
- Plans (`pricing/PlanService`): Free 5 services / 7-day incident history; Pro unlimited / 90 days, valid 31 days per payment; Enterprise + admins unlimited; COMPLIMENTARY_PLAN_EMAILS (set to the owner's account). Enforced on add service / project / add part (403 plan_limit with a clear message); incident list hides resolved incidents older than the history window. `/api/account/plan` + "Your plan" panel on Account & security. `/api/payments/plan` now uses PlanService (expiry aware).
- Tests: 257 passing (PlanServiceTest added). Browser-verified as a fresh client: limits, plan panel, both downloads, live machine metrics. Test data deleted.
- Still needed for real clients: hosting + domain + HTTPS, Razorpay keys (the user will add), SMTP for reset-code emails. Payments are one-off monthly (no automatic renewal/subscriptions yet); teams/seats ("per user") are not implemented: one plan per account.

## Admin console redesign (2026-10-23)
- `/admin` now has 5 tabs kept in the address (`?tab=users|projects|payments|audit`), a live "All systems normal" status pill, and shared table/KPI/search/filter/pill pieces in `components/admin/AdminUi.tsx`.
- Overview: KPI cards (accounts +7d/+30d, Pro & Enterprise, revenue this month in ₹, open incidents), 14-day sign-ups bar chart (hover a bar), plan mix + two-step adoption meters, system health (DB, memory bar, DB size, threads, uptime, Java), platform usage, open incidents table (customer shown), maintenance.
- Users: table with search + role/plan filters; plan, services, two-step, last sign-in, joined; actions: role, reset code, sign out everywhere, switch off two-step, delete (all confirmed).
- Projects: table with search + status filter. Payments (new): totals + table + CSV export. Audit log: search, action filter, CSV export (formula-safe cells), sensitive actions highlighted.
- Backend: `admin/AdminInsightsController` (`/api/admin/insights`, `/users/details`, `/payments`, `/users/{id}/sign-out-everywhere`, `/users/{id}/two-step-off`, both audited). Security fix: other admins can no longer create a reset code for, or switch off two-step login of, the main admin (403); two-step-off on yourself is refused (use Settings).
- Verified: 257 backend tests pass, type-check clean, all tabs checked in the browser at desktop and phone width; temporary QA admin deleted.

## Plans: 7-day Pro trial, then Free = website/API checks (2026-10-23)
- `PlanService`: every new account is on a 7-day "Pro trial" (from `users.created_at`, no card). After that, Free = up to 3 services, website/API checks, alerts, 7-day incidents, `fullAccess=false`. Pro/Enterprise/admins/complimentary unchanged. Payments now stack: paying early adds 31 days on top of the days left.
- Server enforcement on Free: connecting apps/computers (PUSH service, ingest key, test report) -> 403 plan_limit; `/api/logs`, `/api/services/{id}/logs`, `/api/traces` -> 403; machine metrics returns empty; `/api/ingest` answers `accepted:false` (like paused); the silent-app checker marks such apps "unknown" and resolves their open incidents instead of opening new ones. Nothing is deleted.
- `/api/account/plan` adds `fullAccess` and `trialEndsAt`; admin insights count `trial`.
- Dashboard: `context/PlanContext` (plan + in-app `upgrade()` via Razorpay), `components/plan/ProGate` (Dependencies, Logs, Metrics, Traces, Root Cause show an upgrade screen on Free), `PlanBanner` (trial countdown / Free / renew in last 5 days, closable per session), sidebar lock + PRO tag, Settings "Your plan" with in-app Upgrade, Services page hides app-connect + logs on Free.
- Pricing text (`seed/plans.json`): `PlanSeeder` now refreshes wording on every start but keeps prices from the DB. Pro period "/month".
- Tests: 259 passing (PlanServiceTest rewritten: trial, Free limits, renew-early). Browser-checked as trial and Free accounts; test accounts deleted.

## Live demo company "Acme Shop" + pricing fixes (2026-10-23)
- Blank Pricing page on first visit: `PageTransition` used framer-motion `AnimatePresence mode="wait"`, whose exit animation could hang, leaving the old page/blank until refresh. Now a plain CSS `.page-enter` fade (cannot leave content hidden). Public Pricing shows amounts only (no payment there): "Start for free" / "Start 7-day free trial" -> /signup, signed in -> /plans; retries loading plans while the backend starts.
- In-app **Plans & billing** (`/plans`, sidebar "Account"): current plan (trial days / paid until / usage), the three plans with in-app Upgrade / "Add a month", payment history from new `GET /api/payments/history` (own paid payments only).
- `demo/DemoWorkspace`: on start-up creates (once) `demo@rootcause.io` (random unknown password) with project "Acme Shop" (website -> Checkout API -> Orders database, API -> prod-server-1), a real example.com check, 24 h of check history, 3 past incidents with notes, 2 paused alert channels with sent history, 6 past signals, public status page `/status/acme-shop`. A built-in agent posts through `IngestController` every 30 s (latency, CPU/mem/disk, logs, traces); minutes 20-23 of every 30 min the database is down -> real incidents, signals, and Root Cause = "Orders database". `DEMO_ENABLED=false` switches it off (tests set `app.demo.enabled=false`).
- `POST /api/auth/demo` (public) signs in to it (session-only token); `DemoReadOnly` refuses every POST/PUT/PATCH/DELETE for it (403 demo_read_only) except /api/auth/*. PlanService treats it as complimentary Pro. Alerts are per account, so its outages never notify real users.
- Frontend: `DemoButton` ("Explore the live demo") on the home hero and login page; `DemoBanner` on every dashboard page with "Start your free trial".
- Verified: 259 tests pass; every section shows data in the browser; live outage opened INC for database + API and Root Cause said Orders database (95%).

## Sample data in every account (2026-10-23)
- The Acme Shop is now sample data for EVERY account (user's choice), not only the demo login: `demo/SampleData` (Order 11) adds it on start-up to every user without `users.sample_data_off`, and `AuthController.signup` adds it to each new account. Ids per account: `sample-<8 hex of sha256(email)>-website|-checkout-api|-orders-db|-prod-server|-marketing` (demo keeps `demo-acme-*`); project "Acme Shop (sample)"; channels "... (sample)"; status page `/status/acme-shop-<hex>`.
- `services.sample` column: sample services don't count against plan limits (`PlanService.countOwn`). The live agent reports for every account with full access (trial/Pro/admin); Free accounts' sample apps go quiet like any connected app.
- `GET/POST/DELETE /api/account/sample-data` (Settings "Sample data" panel: remove / add back; removing sets `sample_data_off` so it isn't re-added). `SampleDataBanner` explains it on dashboard pages (closable per session). Deleting an account removes its sample data too.
- `DemoWorkspace` now only creates the demo user; the read-only demo login is unchanged.
- Verified: all 5 accounts got the shop; a new sign-up gets it, plan "used" stays 0, remove/add back works, every section shows data in the browser; 259 tests pass; test account deleted with no leftovers.

## Share with someone far away (2026-10-23)
- `SHARE-ONLINE.bat` -> `start-all.ps1 -Share`: safe settings (RESET_CODE_IN_RESPONSE=false, ALLOW_PRIVATE_TARGETS=false), production build on port 4173 (`vite preview`), then a free Cloudflare quick tunnel; the https://....trycloudflare.com link is printed, copied to the clipboard and opened. Needs `cloudflared` once: `winget install --id Cloudflare.cloudflared` (the script says so if it's missing). `stop-all.ps1` also stops 4173 and the tunnel.
- `vite.config.ts`: dev + preview `allowedHosts: ['.trycloudflare.com']`; the /api proxy drops the browser's Origin header (one site from the browser's view; token auth, no cookies) so the backend's CORS check doesn't refuse visits through the link.
- Verified by simulating a *.trycloudflare.com visitor: page 200, demo login 200, plans 200; unknown host 403; normal mode unchanged. Real tunnel not run yet (cloudflared not installed).

## Security fixes C1, C2, H1-H4 (2026-10-31) - see SECURITY-AUDIT.md
- Spring Boot 3.5.16 + Flyway (V1 baseline from the live schema, V2 email verification), `ddl-auto=validate`; DB user `rce_app` (non-superuser owner, 40-char password in secrets.local.ps1 as DB_USERNAME/DB_PASSWORD; backup.ps1 uses it).
- Admin only via `AdminBootstrap` (ADMIN_EMAIL = owner's Gmail; ADMIN_INITIAL_PASSWORD for a new server); sign-up is always USER.
- `UnsafeSettingsGuard`: RESET_CODE_IN_RESPONSE / ALLOW_PRIVATE_TARGETS (both default false) refused unless PUBLIC_URL is localhost.
- Email verification when SMTP is configured (`/api/auth/verify-email`, `/resend`; `VerifyEmailCard` on sign-up and login). Complimentary Pro requires a verified email. Demo account never gets reset codes.
- 264 tests pass (new: AdminBootstrapTest, UnsafeSettingsGuardTest). Left for the user: demote/delete admin@rootcause.io, change the postgres superuser password.

## Medium security fixes M1-M8 (2026-10-31) - see SECURITY-AUDIT.md
- Session = HttpOnly SameSite=Strict cookie `rce_session` (Path=/api) + `X-Requested-With: rce` on changes (`AuthCookies`, `JwtAuthFilter`, `installApiHeaders` in main.tsx); `/api/auth/logout`; frontend no longer stores tokens (getToken() returns null).
- LoginThrottle per account+address / address / account, separate email-code limits, global sign-up cap; test alerts 5/channel/hour; 100-service cap for trial/Pro; sample agent only for accounts active in 24 h.
- `server.forward-headers-strategy=native` + Vite proxy `xfwd`; Razorpay webhook `/api/payments/webhook` (RAZORPAY_WEBHOOK_SECRET); TargetPolicy DNS pinning + more blocked ranges.
- Encrypted, self-checking backups: `backup.ps1` + `backup-crypto.ps1` + `restore-backup.ps1` (-Check / restore) + `SCHEDULE-BACKUP.bat`; BACKUP_SECRET in secrets.local.ps1.
- 273 tests pass.
