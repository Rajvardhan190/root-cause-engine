package com.rootcause.server.demo;

import com.rootcause.server.alerts.AlertChannelEntity;
import com.rootcause.server.alerts.AlertChannelRepository;
import com.rootcause.server.alerts.AlertLogEntity;
import com.rootcause.server.alerts.AlertLogRepository;
import com.rootcause.server.alerts.SecretBox;
import com.rootcause.server.catalog.CheckResultEntity;
import com.rootcause.server.catalog.CheckResultRepository;
import com.rootcause.server.catalog.IngestController;
import com.rootcause.server.catalog.IngestKeys;
import com.rootcause.server.catalog.ServiceEntity;
import com.rootcause.server.catalog.ServiceFactory;
import com.rootcause.server.catalog.ServiceLinkEntity;
import com.rootcause.server.catalog.ServiceLinkRepository;
import com.rootcause.server.catalog.ServiceRepository;
import com.rootcause.server.cleanup.ServiceDataCleaner;
import com.rootcause.server.incidents.IncidentNoteEntity;
import com.rootcause.server.incidents.IncidentNoteRepository;
import com.rootcause.server.incidents.IncidentService;
import com.rootcause.server.logs.LogRules;
import com.rootcause.server.pricing.PlanService;
import com.rootcause.server.security.Tenancy;
import com.rootcause.server.signals.SignalEntity;
import com.rootcause.server.signals.SignalRepository;
import com.rootcause.server.statuspage.StatusPageEntity;
import com.rootcause.server.statuspage.StatusPageRepository;
import com.rootcause.server.traces.TraceRules;
import com.rootcause.server.user.User;
import com.rootcause.server.user.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ThreadLocalRandom;
import java.util.stream.Collectors;

/**
 * Sample data: every account gets "Acme Shop", a made-up online store that
 * fills every section of the dashboard with believable, live data, so the
 * product explains itself before the customer connects anything of their own.
 * (The read-only "Explore the live demo" account shows the same shop.)
 *
 * What each account gets (once, on sign-up, or on start-up for older accounts):
 * a website, a checkout API, an orders database and a server, linked into a
 * chain; a real check of example.com; a day of check history; three past
 * outages with notes; two paused alert channels with their history; signals;
 * a public status page.
 *
 * While the app runs, a built-in agent reports for every account's shop
 * every 30 seconds through the same API a real agent uses (`/api/ingest`):
 * response times, CPU / memory / disk, logs and request traces. Minutes 20-23
 * of every half hour the orders database is down, so there is a fresh
 * incident to investigate; Root Cause then points at the database.
 *
 * Several copies of the server may share one database (hosts do this when it
 * is busy or updated): they all use the same keys, and only one reports at a time.
 *
 * Sample services are marked {@code sample}: they don't count against the
 * plan, and "Remove sample data" in Settings deletes all of it at once (and it
 * isn't added back). After a trial ends, the Free plan stops accepting the
 * shop's reports like any other connected app.
 *
 * DEMO_ENABLED=false switches sample data and the live demo off.
 */
@Component
@Order(11)
public class SampleData implements ApplicationRunner {

    /** The demo account keeps the ids and names it was first created with. */
    private static final String DEMO_PREFIX = "demo-acme";
    private static final String SAMPLE_MARK = " (sample)";

    private static final String WEBSITE = "-website";
    private static final String API = "-checkout-api";
    private static final String DATABASE = "-orders-db";
    private static final String SERVER = "-prod-server";
    private static final String MARKETING = "-marketing";
    private static final List<String> REPORTING = List.of(WEBSITE, API, DATABASE, SERVER);

    /** The shop repeats this cycle; the database outage is minutes 20-23 of it. */
    private static final int CYCLE_MINUTES = 30;
    private static final int OUTAGE_START = 20;
    private static final int OUTAGE_END = 24;

    private static final Logger LOG = LoggerFactory.getLogger(SampleData.class);

    private final boolean enabled;
    private final UserRepository users;
    private final ServiceRepository services;
    private final ServiceLinkRepository links;
    private final CheckResultRepository checks;
    private final IncidentService incidents;
    private final IncidentNoteRepository notes;
    private final AlertChannelRepository channels;
    private final AlertLogRepository alertLog;
    private final StatusPageRepository statusPages;
    private final SignalRepository signals;
    private final ServiceDataCleaner cleaner;
    private final SecretBox box;
    private final IngestController ingest;
    private final PlanService plans;
    private final TransactionTemplate transaction;

    /** Another copy of the server reported this recently: leave it to that one. Shorter than the 30 s between reports. */
    private static final Duration JUST_REPORTED = Duration.ofSeconds(20);

    private final Map<String, Boolean> wasDown = new ConcurrentHashMap<>();
    private long tick;

    public SampleData(@Value("${app.demo.enabled:true}") boolean enabled, UserRepository users,
                      ServiceRepository services, ServiceLinkRepository links, CheckResultRepository checks,
                      IncidentService incidents, IncidentNoteRepository notes, AlertChannelRepository channels,
                      AlertLogRepository alertLog, StatusPageRepository statusPages, SignalRepository signals,
                      ServiceDataCleaner cleaner, SecretBox box, IngestController ingest, PlanService plans,
                      PlatformTransactionManager transactionManager) {
        this.enabled = enabled;
        this.users = users;
        this.services = services;
        this.links = links;
        this.checks = checks;
        this.incidents = incidents;
        this.notes = notes;
        this.channels = channels;
        this.alertLog = alertLog;
        this.statusPages = statusPages;
        this.signals = signals;
        this.cleaner = cleaner;
        this.box = box;
        this.ingest = ingest;
        this.plans = plans;
        this.transaction = new TransactionTemplate(transactionManager);
    }

    /** On start-up: every account that hasn't removed it gets the sample shop, and the agents get keys. */
    @Override
    public void run(ApplicationArguments args) {
        if (!enabled) {
            return;
        }
        // The first version of the demo shop didn't have the "sample" mark yet.
        services.findAll().stream()
                .filter(s -> s.getId().startsWith(DEMO_PREFIX + "-") && !s.isSample())
                .forEach(s -> {
                    s.setSample(true);
                    services.save(s);
                });
        for (User u : users.findAll()) {
            if (!u.isSampleDataOff()) {
                try {
                    addFor(u.getEmail());
                } catch (RuntimeException e) {
                    LOG.warn("Could not add sample data for {}: {}", u.getEmail(), e.getMessage());
                }
            }
        }
        for (ServiceEntity s : services.findBySampleTrue()) {
            if (REPORTING.stream().anyMatch(s.getId()::endsWith)) {
                giveKey(s);
            }
        }
    }

    // ------------------------------------------------------------------
    // Per account: has / add / remove
    // ------------------------------------------------------------------

    public boolean isEnabled() {
        return enabled;
    }

    public boolean hasSample(String ownerEmail) {
        String owner = Tenancy.normalize(ownerEmail);
        return owner != null && services.existsById(prefix(owner) + WEBSITE);
    }

    /** Adds the sample shop to an account (does nothing if it's already there). */
    public synchronized void addFor(String ownerEmail) {
        String owner = Tenancy.normalize(ownerEmail);
        if (!enabled || owner == null) {
            return;
        }
        String p = prefix(owner);
        if (!services.existsById(p + WEBSITE)) {
            // All or nothing: a server stopped halfway starts again next time, instead of keeping half a shop.
            transaction.executeWithoutResult(t -> seed(owner, p));
            for (String part : REPORTING) {
                services.findById(p + part).ifPresent(this::giveKey);
            }
        }
        if (signals.findBySourceOrderByDisplayOrder(p + DATABASE).isEmpty()) {
            transaction.executeWithoutResult(t -> seedSignals(p));
        }
    }

    /** Deletes all of an account's sample data: services, history, incidents, alerts, status page. */
    public synchronized void removeFor(String ownerEmail) {
        String owner = Tenancy.normalize(ownerEmail);
        if (owner == null) {
            return;
        }
        String p = prefix(owner);
        for (ServiceEntity s : services.findByOwnerOrderByDisplayOrderAsc(owner)) {
            if (s.isSample()) {
                cleaner.deleteAllFor(s.getId());
                services.delete(s);
            }
        }
        List<AlertChannelEntity> sampleChannels = channels.findAll().stream()
                .filter(c -> owner.equalsIgnoreCase(c.getCreatedBy()) && c.getName().endsWith(SAMPLE_MARK))
                .toList();
        List<Long> ids = sampleChannels.stream().map(AlertChannelEntity::getId).toList();
        alertLog.deleteAll(alertLog.findAll().stream().filter(l -> ids.contains(l.getChannelId())).toList());
        channels.deleteAll(sampleChannels);
        statusPages.findBySlug(statusSlug(owner)).ifPresent(statusPages::delete);
        wasDown.remove(p);
    }

    /** Ids, names and links are per account: "sample-1a2b3c4d-website", or "demo-acme-website" for the demo. */
    static String prefix(String owner) {
        if (DemoWorkspace.EMAIL.equals(owner)) {
            return DEMO_PREFIX;
        }
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(owner.getBytes(StandardCharsets.UTF_8));
            return "sample-" + HexFormat.of().formatHex(hash).substring(0, 8);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private static String statusSlug(String owner) {
        return DemoWorkspace.EMAIL.equals(owner) ? "acme-shop" : "acme-shop-" + prefix(owner).substring(7);
    }

    private static String project(String owner) {
        return DemoWorkspace.EMAIL.equals(owner) ? "Acme Shop" : "Acme Shop" + SAMPLE_MARK;
    }

    /** The built-in agent's key: made from the server's secret, so every copy of the server has the same one. */
    private String key(String serviceId) {
        return IngestKeys.fromBytes(box.derive("sample-agent:" + serviceId));
    }

    private void giveKey(ServiceEntity s) {
        String hash = IngestKeys.hash(key(s.getId()));
        if (!hash.equals(s.getIngestKeyHash())) {
            s.setIngestKeyHash(hash);
            services.save(s);
        }
    }

    // ------------------------------------------------------------------
    // The shop
    // ------------------------------------------------------------------

    private void seed(String owner, String p) {
        String project = project(owner);
        ServiceEntity website = service(owner, project, p + WEBSITE, "Acme Shop website", "frontend", "frontend", 1,
                "Sample data: the online shop customers browse and buy from (reports in with an API key).");
        website.setUptimeTarget(99.9);
        ServiceEntity api = service(owner, project, p + API, "Checkout API", "backend", "api", 2,
                "Sample data: takes orders and payments for the shop (reports in with an API key).");
        api.setUptimeTarget(99.5);
        ServiceEntity db = service(owner, project, p + DATABASE, "Orders database", "database", "database", 3,
                "Sample data: PostgreSQL with every order and customer (reported by the API's health check).");
        ServiceEntity server = service(owner, project, p + SERVER, "prod-server-1", "server", "compute", 4,
                "Sample data: the cloud server the API runs on, with CPU, memory and disk every 30 seconds.");
        services.saveAll(List.of(website, api, db, server));

        // A real check of a real public website, done by our own checker.
        ServiceEntity marketing = ServiceFactory.newBlank(services, "Marketing site");
        marketing.setId(p + MARKETING);
        marketing.setOwner(owner);
        marketing.setSample(true);
        marketing.setCategory("frontend");
        marketing.setHealthCheckUrl("https://example.com/");
        marketing.setCheckType("HTTP");
        marketing.setCheckIntervalSeconds(60);
        marketing.setDisplayOrder(5);
        marketing.setDescription("Sample data: a real website check of example.com every minute (status, speed, SSL).");
        services.save(marketing);

        // The shop's chain: website -> API -> database, and the API runs on the server.
        links.save(new ServiceLinkEntity(website.getId(), api.getId()));
        links.save(new ServiceLinkEntity(api.getId(), db.getId()));
        links.save(new ServiceLinkEntity(api.getId(), server.getId()));

        Instant now = Instant.now();
        record Past(ServiceEntity s, String what, Instant start, int minutes, String note, String author) {
        }
        List<Past> past = List.of(
                new Past(db, "The orders database stopped answering: all 20 connections were in use during the evening sale.",
                        now.minus(Duration.ofHours(26)), 14,
                        "Root cause: connection pool too small for the sale traffic. Raised it from 20 to 50 and added an alert at 80% use.",
                        "Priya (on call)"),
                new Past(api, "The checkout API returned errors after release v2.13: a missing setting for the new payment provider.",
                        now.minus(Duration.ofDays(3)).minus(Duration.ofHours(5)), 6,
                        "Rolled back to v2.12 in 4 minutes, then shipped v2.13.1 with the setting. Added it to the release checklist.",
                        "Arjun (backend)"),
                new Past(website, "The website was down for visitors: the SSL certificate renewal failed on the load balancer.",
                        now.minus(Duration.ofDays(5)).minus(Duration.ofHours(2)), 9,
                        "Renewed the certificate by hand; certificate expiry is now watched (30 / 7 / 1 day warnings).",
                        "Priya (on call)"));

        // A day of check history, one point every 5 minutes, with the past outages in it.
        List<CheckResultEntity> history = new ArrayList<>();
        for (ServiceEntity s : List.of(website, api, db, server)) {
            for (int m = 24 * 60; m > 0; m -= 5) {
                Instant at = now.minus(Duration.ofMinutes(m));
                boolean down = past.stream().anyMatch(x -> x.s().getId().equals(s.getId())
                        && !at.isBefore(x.start()) && at.isBefore(x.start().plus(Duration.ofMinutes(x.minutes()))));
                history.add(new CheckResultEntity(s.getId(), at, !down, down ? 0 : normalLatency(s.getId())));
            }
        }
        // Every minute around each past outage, so Root Cause can explain it. The API goes down a minute
        // after the database it depends on; the other two outages stay with the part that caused them.
        for (Past x : past) {
            for (ServiceEntity s : List.of(website, api, db, server)) {
                int downFrom = s == x.s() ? 0 : s == api && x.s() == db ? 1 : Integer.MAX_VALUE;
                for (int m = -10; m <= x.minutes() + 2; m++) {
                    boolean down = m >= downFrom && m < x.minutes();
                    history.add(new CheckResultEntity(s.getId(), x.start().plus(Duration.ofMinutes(m)), !down,
                            down ? 0 : normalLatency(s.getId())));
                }
            }
        }
        checks.saveAll(history);

        String mark = DemoWorkspace.EMAIL.equals(owner) ? "" : SAMPLE_MARK;
        AlertChannelEntity discord = new AlertChannelEntity("discord", "#acme-alerts" + mark,
                box.encrypt("https://discord.com/api/webhooks/0/acme-sample"), "discord.com/…/acme-sample", owner);
        AlertChannelEntity email = new AlertChannelEntity("email", "On-call email" + mark,
                box.encrypt("oncall@acme-shop.example"), "oncall@…example", owner);
        // Paused, so sample data never really sends anything; the history below shows what it would do.
        discord.setEnabled(false);
        email.setEnabled(false);
        channels.saveAll(List.of(discord, email));

        // Oldest first: the list shows the last one recorded at the top.
        for (Past x : past.reversed()) {
            Instant end = x.start().plus(Duration.ofMinutes(x.minutes()));
            String incidentId = incidents.recordPast(x.s().getId(), x.s().getName(), x.what(), x.start(), end);
            notes.save(new IncidentNoteEntity(incidentId, x.author(), x.note(), end.plus(Duration.ofMinutes(12))));
            for (AlertChannelEntity c : List.of(discord, email)) {
                AlertLogEntity opened = new AlertLogEntity(c.getId(), c.getName(), incidentId, x.s().getId(),
                        AlertLogEntity.OPENED, AlertLogEntity.SENT, "Sample data (not really sent)");
                opened.setCreatedAt(x.start().plusSeconds(20));
                AlertLogEntity resolved = new AlertLogEntity(c.getId(), c.getName(), incidentId, x.s().getId(),
                        AlertLogEntity.RESOLVED, AlertLogEntity.SENT, "Sample data (not really sent)");
                resolved.setCreatedAt(end.plusSeconds(20));
                alertLog.saveAll(List.of(opened, resolved));
            }
        }

        if (statusPages.findBySlug(statusSlug(owner)).isEmpty()
                && statusPages.findByOwnerAndProject(owner, project).isEmpty()) {
            statusPages.save(new StatusPageEntity(owner, project, statusSlug(owner), true));
        }
    }

    /** A few earlier events for the signal feed, so it isn't empty before the first live outage. */
    private void seedSignals(String p) {
        record Event(String source, String type, String text, String severity, String time) {
        }
        List<Event> events = List.of(
                new Event(p + API, "DEPLOY", "Checkout API v2.13.1 deployed (adds the missing payment setting)", "info", "09:42"),
                new Event(p + DATABASE, "CONNECTION_POOL_EXHAUSTED",
                        "Orders database: all 20 connections in use during the evening sale", "critical", "19:03"),
                new Event(p + API, "ERROR_SPIKE", "Checkout API: 58% of requests failing (database timeouts)", "critical", "19:04"),
                new Event(p + SERVER, "HIGH_MEMORY", "prod-server-1 memory at 91% during the sale", "warning", "19:05"),
                new Event(p + DATABASE, "CONFIG_CHANGE", "Connection pool raised from 20 to 50", "info", "19:15"),
                new Event(p + DATABASE, "RECOVERED", "Orders database answering normally again", "info", "19:17"));
        int order = signals.minDisplayOrder();
        for (Event e : events) {
            signals.save(SignalEntity.create("sig-" + UUID.randomUUID().toString().substring(0, 8),
                    e.time(), e.source(), e.type(), e.text(), e.severity(), --order));
        }
    }

    private ServiceEntity service(String owner, String project, String id, String name, String role, String category,
                                  int order, String description) {
        ServiceEntity e = ServiceFactory.newBlank(services, name);
        e.setId(id);
        e.setOwner(owner);
        e.setSample(true);
        e.setProject(project);
        e.setRole(role);
        e.setCategory(category);
        e.setDisplayOrder(order);
        e.setDescription(description);
        e.setHealthCheckUrl(null);
        return e;
    }

    // ------------------------------------------------------------------
    // The live agents
    // ------------------------------------------------------------------

    /** Reports for every account's shop every 30 seconds, exactly like a customer's agent would. */
    @Scheduled(initialDelay = 15000, fixedDelay = 30000)
    public void report() {
        if (!enabled) {
            return;
        }
        long minute = Instant.now().getEpochSecond() / 60 % CYCLE_MINUTES;
        boolean down = minute >= OUTAGE_START && minute < OUTAGE_END;
        tick++;

        Map<String, List<ServiceEntity>> byOwner = services.findBySampleTrue().stream()
                .filter(s -> s.getOwner() != null)
                .collect(Collectors.groupingBy(ServiceEntity::getOwner));
        for (Map.Entry<String, List<ServiceEntity>> account : byOwner.entrySet()) {
            try {
                // After a trial, Free accounts don't accept connected apps; nothing to send.
                if (!plans.hasFullAccess(account.getKey()) || !recentlyActive(account.getKey())) {
                    continue;
                }
                String p = prefix(account.getKey());
                boolean before = wasDown.getOrDefault(p, false);
                boolean starting = down && !before;
                boolean recovering = !down && before;
                wasDown.put(p, down);
                if (justReported(account.getValue())) {
                    continue;
                }
                send(p + DATABASE, database(down, starting, recovering));
                send(p + API, api(down, starting, recovering, minute));
                send(p + WEBSITE, website(down));
                send(p + SERVER, server(down));
            } catch (RuntimeException e) {
                LOG.debug("Sample report for {} skipped: {}", account.getKey(), e.getMessage());
            }
        }
    }

    /**
     * The shop is only kept live for accounts someone actually uses (signed up or signed in during the
     * last day) and for the demo, so piles of idle or fake sign-ups don't fill the database.
     */
    private boolean recentlyActive(String owner) {
        if (DemoWorkspace.EMAIL.equals(owner)) {
            return true;
        }
        Instant since = Instant.now().minus(Duration.ofDays(1));
        return users.findByEmail(owner)
                .map(u -> (u.getLastLoginAt() != null && u.getLastLoginAt().isAfter(since))
                        || (u.getCreatedAt() != null && u.getCreatedAt().isAfter(since)))
                .orElse(false);
    }

    private void send(String serviceId, IngestController.IngestRequest request) {
        ingest.ingest(key(serviceId), request);
    }

    private static boolean justReported(List<ServiceEntity> shop) {
        Instant since = Instant.now().minus(JUST_REPORTED);
        return shop.stream()
                .filter(s -> REPORTING.stream().anyMatch(s.getId()::endsWith) && s.getLastCheckedAt() != null)
                .anyMatch(s -> Instant.parse(s.getLastCheckedAt()).isAfter(since));
    }

    private IngestController.IngestRequest database(boolean down, boolean starting, boolean recovering) {
        List<IngestController.IngestSignal> events = new ArrayList<>();
        if (starting) {
            events.add(new IngestController.IngestSignal("CONNECTION_POOL_EXHAUSTED",
                    "Orders database: all 20 connections in use, new queries are waiting", "critical"));
        }
        if (recovering) {
            events.add(new IngestController.IngestSignal("RECOVERED",
                    "Orders database answering again after the connection pool drained", "info"));
        }
        List<LogRules.Line> logs = new ArrayList<>();
        if (down) {
            logs.add(new LogRules.Line("error", "FATAL: remaining connection slots are reserved (20/20 in use)"));
        } else if (recovering) {
            logs.add(new LogRules.Line("info", "Connections back to normal (6/20 in use)"));
        } else if (tick % 2 == 0) {
            logs.add(new LogRules.Line("info", tick % 4 == 0
                    ? "checkpoint complete: wrote " + jitter(180, 60) + " buffers"
                    : "automatic vacuum of table \"orders\": " + jitter(40, 20) + " dead rows removed"));
        }
        return new IngestController.IngestRequest(down ? 5000 : jitter(9, 4), down ? 5000 : jitter(22, 6),
                down ? 40L : 2400L, down ? 40L : 0L, 30, !down, events, null, null, null, logs, null);
    }

    private IngestController.IngestRequest api(boolean down, boolean starting, boolean recovering, long minute) {
        List<IngestController.IngestSignal> events = new ArrayList<>();
        if (starting) {
            events.add(new IngestController.IngestSignal("ERROR_SPIKE",
                    "Checkout API: 62% of requests failing (database timeouts)", "critical"));
        }
        boolean deploy = minute == 5 && tick % 2 == 0;
        if (deploy) {
            events.add(new IngestController.IngestSignal("DEPLOY", "Checkout API v2.14.0 deployed", "info"));
        }
        List<LogRules.Line> logs = new ArrayList<>();
        int order = 1040 + (int) (tick % 900);
        if (down) {
            logs.add(new LogRules.Line("error",
                    "Could not get a database connection within 5000 ms (pool 20/20 in use) – POST /api/checkout"));
            logs.add(new LogRules.Line("error", "Order #A" + order + " failed: database timeout, customer shown a retry page"));
        } else {
            logs.add(new LogRules.Line("info", "POST /api/checkout 201 in " + jitter(90, 30) + " ms (order #A" + order + ")"));
            if (tick % 3 == 0) {
                logs.add(new LogRules.Line("info", "GET /api/products?category=shoes 200 in " + jitter(40, 15) + " ms"));
            }
            if (tick % 7 == 0) {
                logs.add(new LogRules.Line("warn", "Slow query orders.find_by_customer took " + jitter(420, 80) + " ms"));
            }
            if (recovering) {
                logs.add(new LogRules.Line("info", "Database connections available again (pool 6/20 in use)"));
            }
        }
        if (deploy) {
            logs.add(new LogRules.Line("info", "Release v2.14.0 started on prod-server-1"));
        }

        List<TraceRules.TraceIn> traces = new ArrayList<>();
        int dbMs = down ? 5000 : jitter(12, 5);
        int apiMs = down ? 5040 : jitter(70, 20);
        int total = (down ? 5200 : jitter(130, 30)) + dbMs;
        traces.add(new TraceRules.TraceIn("POST /checkout", total, down, List.of(
                new TraceRules.SpanIn("render checkout page", "Acme Shop website", 0, total, false),
                new TraceRules.SpanIn("create order", "Checkout API", 40, apiMs + dbMs, down),
                new TraceRules.SpanIn("INSERT INTO orders", "Orders database", 60 + apiMs / 2, dbMs, down))));
        if (!down && tick % 2 == 0) {
            int q = jitter(30, 10);
            traces.add(new TraceRules.TraceIn("GET /products", q + 45, false, List.of(
                    new TraceRules.SpanIn("product list", "Acme Shop website", 0, q + 45, false),
                    new TraceRules.SpanIn("list products", "Checkout API", 10, q + 20, false),
                    new TraceRules.SpanIn("SELECT products", "Orders database", 15, q, false))));
        }
        return new IngestController.IngestRequest(down ? 5040 : jitter(85, 20), down ? 5200 : jitter(210, 40),
                down ? 1300L : 1500L + jitter(200, 100), down ? 806L : (long) jitter(2, 2), 30, !down, events,
                null, null, null, logs, traces);
    }

    private IngestController.IngestRequest website(boolean down) {
        // The website itself stays up; it gets slow and some checkouts fail because the API does.
        List<LogRules.Line> logs = new ArrayList<>();
        if (down) {
            logs.add(new LogRules.Line("warn", "Checkout page: API call took " + jitter(5100, 200) + " ms, showing \"please try again\""));
        } else {
            String[] pages = {"/", "/products/running-shoes", "/cart", "/checkout"};
            logs.add(new LogRules.Line("info", "GET " + pages[(int) (tick % pages.length)] + " 200 in " + jitter(110, 30) + " ms"));
        }
        return new IngestController.IngestRequest(down ? jitter(2400, 300) : jitter(120, 30),
                down ? 4800 : jitter(260, 50), 3000L + jitter(300, 200), down ? 900L : (long) jitter(3, 3), 30,
                true, null, null, null, null, logs, null);
    }

    private IngestController.IngestRequest server(boolean down) {
        double cpu = down ? 78 + ThreadLocalRandom.current().nextDouble(10) : 28 + ThreadLocalRandom.current().nextDouble(15);
        double mem = down ? 84 + ThreadLocalRandom.current().nextDouble(5) : 58 + ThreadLocalRandom.current().nextDouble(6);
        double disk = 71 + (tick % 100) / 100.0;
        List<LogRules.Line> logs = new ArrayList<>();
        if (down && cpu > 80) {
            logs.add(new LogRules.Line("warn", String.format("High load: CPU %.0f%%, memory %.0f%% (checkout retries)", cpu, mem)));
        } else if (tick % 4 == 0) {
            logs.add(new LogRules.Line("info", "Health report: CPU " + Math.round(cpu) + "%, memory " + Math.round(mem)
                    + "%, disk " + Math.round(disk) + "%"));
        }
        return new IngestController.IngestRequest(jitter(2, 1), null, null, null, 30, true, null, cpu, mem, disk, logs, null);
    }

    private static int normalLatency(String id) {
        if (id.endsWith(WEBSITE)) {
            return jitter(120, 30);
        }
        if (id.endsWith(API)) {
            return jitter(85, 20);
        }
        if (id.endsWith(DATABASE)) {
            return jitter(9, 4);
        }
        return jitter(2, 1);
    }

    private static int jitter(int around, int spread) {
        return Math.max(1, around + ThreadLocalRandom.current().nextInt(-spread, spread + 1));
    }
}
