package com.rootcause.server.catalog;

import com.rootcause.server.incidents.IncidentService;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.InputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

/**
 * The real measurement. Given a target, this actually contacts it, times how
 * long it takes, and records whether it came back OK. Every check is stored
 * in the `service_checks` table, and the service's headline numbers (status,
 * latency, p95, error rate, 30-day uptime) are computed from that history.
 *
 * Two kinds of check, chosen by the entity's checkType:
 *   - "HTTP": send a web GET request and look at the status code.
 *   - "TCP":  open a plain socket to host:port and see if it accepts it
 *     (for things that don't speak web, like PostgreSQL on port 5432).
 *
 * The network probe is deliberately separate from saving the result, so a
 * slow or dead target never holds a database transaction open.
 */
@Service
public class MonitorService {

    /** Responses slower than this (ms) are flagged "warning" even if they succeed. */
    private static final int SLOW_MS = 1000;
    private static final Duration TIMEOUT = Duration.ofSeconds(8);
    private static final int UPTIME_WINDOW_DAYS = 30;
    /** How many recent checks feed the p95 latency, and how many feed the error rate. */
    private static final int P95_SAMPLE = 100;
    private static final int ERROR_RATE_SAMPLE = 20;

    /** The raw outcome of one network check. */
    public record Probe(boolean up, int latencyMs, String certExpiresAt, String certIssuer) {

        /** A check with no certificate information (a port check, a plain http:// site, or a failure). */
        public Probe(boolean up, int latencyMs) {
            this(up, latencyMs, null, null);
        }
    }

    /** Redirects are followed by hand, so every hop can be checked against {@link TargetPolicy}. */
    private final HttpClient http = HttpClient.newBuilder()
            .followRedirects(HttpClient.Redirect.NEVER)
            .connectTimeout(TIMEOUT)
            .build();
    private static final int MAX_REDIRECTS = 5;

    private final ServiceRepository services;
    private final CheckResultRepository checks;
    private final IncidentService incidents;
    private final boolean allowPrivateTargets;

    /** For tests and local use: private addresses (localhost, 192.168.x.x) may be checked. */
    public MonitorService(ServiceRepository services, CheckResultRepository checks, IncidentService incidents) {
        this(services, checks, incidents, true);
    }

    @org.springframework.beans.factory.annotation.Autowired
    public MonitorService(ServiceRepository services, CheckResultRepository checks, IncidentService incidents,
                          @org.springframework.beans.factory.annotation.Value("${app.monitor.allow-private-targets:true}")
                          boolean allowPrivateTargets) {
        this.services = services;
        this.checks = checks;
        this.incidents = incidents;
        this.allowPrivateTargets = allowPrivateTargets;
    }

    /**
     * Why a (cleaned) target may not be checked from this server, or null when
     * it may. Shown to the person when they add or change a monitor.
     */
    public String targetProblem(String target) {
        try {
            return TargetPolicy.problem(URI.create(target).getHost(), allowPrivateTargets);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    // ------------------------------------------------------------------
    // Probing (network only — no database)
    // ------------------------------------------------------------------

    public Probe probe(String checkType, String target) {
        return probe(checkType, target, null, null);
    }

    /**
     * @param expectedStatus website checks only: the exact status code that
     *                       counts as up (null = any 2xx or 3xx)
     * @param keyword        website checks only: text the page must contain (null = not checked)
     */
    public Probe probe(String checkType, String target, Integer expectedStatus, String keyword) {
        return "TCP".equalsIgnoreCase(checkType) ? probeTcp(target) : probeHttp(target, expectedStatus, keyword);
    }

    /** Longest part of a page that is read when looking for a keyword. */
    private static final int MAX_BODY_BYTES = 512 * 1024;

    private Probe probeHttp(String url, Integer expectedStatus, String keyword) {
        long start = System.nanoTime();
        boolean up = false;
        String[] cert = {null, null};
        try {
            URI current = URI.create(url);
            for (int hop = 0; hop <= MAX_REDIRECTS; hop++) {
                if (targetProblem(current.toString()) != null) {
                    up = false; // never visit an address this server may not reach (also after a redirect)
                    break;
                }
                HttpRequest request = HttpRequest.newBuilder()
                        .uri(current)
                        .timeout(TIMEOUT)
                        .header("User-Agent", "RootCauseEngine-Monitor/1.0")
                        .GET()
                        .build();
                HttpResponse<InputStream> response = http.send(request, HttpResponse.BodyHandlers.ofInputStream());
                int status = response.statusCode();
                Optional<String> location = response.headers().firstValue("Location");
                boolean redirect = status >= 300 && status < 400 && status != 304 && location.isPresent()
                        && hop < MAX_REDIRECTS;
                if (redirect && (expectedStatus == null || expectedStatus != status)) {
                    response.body().close();
                    current = current.resolve(location.get().trim());
                    if (!"http".equalsIgnoreCase(current.getScheme()) && !"https".equalsIgnoreCase(current.getScheme())) {
                        break;
                    }
                    continue;
                }
                String body = null;
                try (InputStream in = response.body()) {
                    if (keyword != null && !keyword.isBlank()) {
                        body = new String(in.readNBytes(MAX_BODY_BYTES), StandardCharsets.UTF_8);
                    }
                }
                up = evaluateHttp(status, body, expectedStatus, keyword);
                cert = certificateOf(response);
                break;
            }
        } catch (Exception ex) {
            // Timed out, DNS failure, connection refused, an expired certificate, etc. — it's down.
            up = false;
        }
        return new Probe(up, elapsedMs(start), cert[0], cert[1]);
    }

    /** The site's own certificate: when it expires (ISO) and a short issuer name. Nulls for plain http. */
    private static String[] certificateOf(HttpResponse<?> response) {
        try {
            return response.sslSession()
                    .map(s -> {
                        try {
                            var first = s.getPeerCertificates()[0];
                            if (first instanceof java.security.cert.X509Certificate x509) {
                                return new String[]{x509.getNotAfter().toInstant().toString(),
                                        issuerName(x509.getIssuerX500Principal().getName())};
                            }
                        } catch (Exception ignored) {
                            // No certificate available.
                        }
                        return new String[]{null, null};
                    })
                    .orElse(new String[]{null, null});
        } catch (Exception e) {
            return new String[]{null, null};
        }
    }

    /** "CN=R11,O=Let's Encrypt,C=US" -> "Let's Encrypt" (the organisation, else the common name). */
    public static String issuerName(String dn) {
        if (dn == null) {
            return null;
        }
        String org = null;
        String cn = null;
        for (String part : dn.split(",(?=(?:[^\"]*\"[^\"]*\")*[^\"]*$)")) {
            String p = part.trim();
            if (p.startsWith("O=")) {
                org = p.substring(2).replace("\"", "");
            } else if (p.startsWith("CN=")) {
                cn = p.substring(3).replace("\"", "");
            }
        }
        String name = org != null ? org : cn;
        return com.rootcause.server.web.Text.cut(name, 200);
    }

    /**
     * Decides whether a website response counts as "up": the status code must
     * match (the exact expected code, or any 2xx/3xx when none is set), and if
     * a keyword is set, the page text must contain it.
     */
    public static boolean evaluateHttp(int statusCode, String body, Integer expectedStatus, String keyword) {
        boolean statusOk = expectedStatus != null
                ? statusCode == expectedStatus
                : statusCode >= 200 && statusCode < 400;
        if (!statusOk) {
            return false;
        }
        if (keyword != null && !keyword.isBlank()) {
            return body != null && body.contains(keyword);
        }
        return true;
    }

    private Probe probeTcp(String target) {
        String host;
        int port;
        try {
            URI uri = URI.create(target);
            host = uri.getHost();
            port = uri.getPort();
            if (host == null || port < 0 || TargetPolicy.problem(host, allowPrivateTargets) != null) {
                return new Probe(false, 0);
            }
        } catch (Exception badTarget) {
            return new Probe(false, 0);
        }

        long start = System.nanoTime();
        boolean up;
        try (Socket socket = new Socket()) {
            socket.connect(new InetSocketAddress(host, port), (int) TIMEOUT.toMillis());
            up = true;
        } catch (Exception ex) {
            up = false;
        }
        return new Probe(up, elapsedMs(start));
    }

    private static int elapsedMs(long startNanos) {
        return (int) ((System.nanoTime() - startNanos) / 1_000_000);
    }

    // ------------------------------------------------------------------
    // Recording (database)
    // ------------------------------------------------------------------

    /** Probe a not-yet-saved or detached entity and apply the result to it (caller saves the entity). */
    public void check(ServiceEntity e) {
        if (!e.isMonitored()) {
            return;
        }
        apply(e, probe(e.getCheckType(), e.getHealthCheckUrl(), e.getExpectedStatus(), e.getKeyword()));
    }

    /**
     * Record an already-measured probe on an entity that is about to be saved
     * (used when several new services are created together and probed in
     * parallel). The caller saves the entity.
     */
    public void applyResult(ServiceEntity e, Probe probe) {
        apply(e, probe);
    }

    /**
     * Save a probe result for service {@code id} — but only if the service
     * still exists, isn't paused, and its target is still the one that was
     * probed. If someone edited, paused or deleted it while the check was in
     * flight, the stale result is dropped instead of overwriting their change.
     */
    @Transactional
    public Optional<ServiceEntity> applyIfCurrent(String id, String target, String checkType, Probe probe) {
        Optional<ServiceEntity> found = services.findById(id);
        if (found.isEmpty()) {
            return Optional.empty();
        }
        ServiceEntity e = found.get();
        if (e.isPaused() || !e.isMonitored()
                || !target.equals(e.getHealthCheckUrl())
                || !checkType.equalsIgnoreCase(e.getCheckType())) {
            return Optional.empty();
        }
        apply(e, probe);
        return Optional.of(services.save(e));
    }

    // ------------------------------------------------------------------
    // Push: an app reports its own numbers (POST /api/ingest)
    // ------------------------------------------------------------------

    /** What a connected app reports. Every field is optional; an empty report is a heartbeat. */
    public record PushReport(Integer latencyMs, Integer p95LatencyMs, Long requests, Long errors,
                             Integer windowSeconds, Boolean up) {
    }

    /** Error share at which a reporting app counts as degraded / down. */
    private static final double WARN_ERROR_PCT = 5.0;
    private static final double DOWN_ERROR_PCT = 50.0;
    private static final int MAX_LATENCY_MS = 600_000;

    /**
     * Record a report from a connected app: store it as a check (so history,
     * uptime and sparklines work exactly like pulled checks), then use the
     * app's own request/error counts for the error rate and throughput.
     * Returns empty if the service is gone or paused.
     */
    @Transactional
    public Optional<ServiceEntity> applyPush(String id, PushReport r) {
        Optional<ServiceEntity> found = services.findById(id);
        if (found.isEmpty() || found.get().isPaused()) {
            return Optional.empty();
        }
        ServiceEntity e = found.get();

        long requests = Math.max(0, r.requests() == null ? 0 : r.requests());
        long errors = Math.min(requests, Math.max(0, r.errors() == null ? 0 : r.errors()));
        double reportedErrorPct = requests > 0 ? (errors * 100.0) / requests : 0.0;
        boolean up = r.up() != null ? r.up() : reportedErrorPct < DOWN_ERROR_PCT;
        int latency = clamp(r.latencyMs() == null ? 0 : r.latencyMs(), 0, MAX_LATENCY_MS);

        apply(e, new Probe(up, latency));

        if (up && r.p95LatencyMs() != null) {
            e.setLatencyP95Ms(clamp(r.p95LatencyMs(), 0, MAX_LATENCY_MS));
        }
        if (requests > 0) {
            int window = clamp(r.windowSeconds() == null ? 60 : r.windowSeconds(), 1, 86_400);
            e.setErrorRatePct(Math.round(reportedErrorPct * 100.0) / 100.0);
            e.setRequestsPerSec(Math.round((requests / (double) window) * 10.0) / 10.0);
        }
        if (up && reportedErrorPct >= WARN_ERROR_PCT) {
            e.setStatus("warning");
        }
        return Optional.of(services.save(e));
    }

    /**
     * If a connected app has gone silent for longer than {@code maxSilence},
     * record one "down" check (a missed heartbeat). Only fires on the
     * transition, so a service that stays silent isn't written to forever.
     *
     * @param watchingSince since when this server has been watching without a break. Silence is only
     *                      counted from then on: while the server was off, no app could report.
     */
    @Transactional
    public void markStaleIfSilent(String id, Duration maxSilence, Instant watchingSince) {
        Optional<ServiceEntity> found = services.findById(id);
        if (found.isEmpty()) {
            return;
        }
        ServiceEntity e = found.get();
        if (e.isPaused() || e.getLastCheckedAt() == null || "critical".equals(e.getStatus())) {
            return;
        }
        try {
            Instant last = Instant.parse(e.getLastCheckedAt());
            Instant silentFrom = last.isAfter(watchingSince) ? last : watchingSince;
            if (Duration.between(silentFrom, Instant.now()).compareTo(maxSilence) > 0) {
                apply(e, new Probe(false, 0));
                services.save(e);
            }
        } catch (Exception ignored) {
            // Unparseable timestamp: leave the service alone.
        }
    }

    private static int clamp(int value, int min, int max) {
        return Math.max(min, Math.min(max, value));
    }

    /** Store the check, then recompute the entity's headline numbers from history. */
    private void apply(ServiceEntity e, Probe p) {
        Instant now = Instant.now();
        checks.save(new CheckResultEntity(e.getId(), now, p.up(), p.latencyMs()));

        e.setCheckCount(e.getCheckCount() + 1);
        if (p.up()) {
            e.setUpCount(e.getUpCount() + 1);
        }
        e.setLastCheckedAt(now.toString());
        e.setLatencyMs(p.latencyMs());
        if (p.certExpiresAt() != null) {
            e.setCertificate(p.certExpiresAt(), p.certIssuer());
        }

        // Status reflects the latest check.
        if (!p.up()) {
            e.setStatus("critical");
            e.setLastIncidentAt(now.toString());
        } else if (p.latencyMs() > SLOW_MS) {
            e.setStatus("warning");
        } else {
            e.setStatus("healthy");
        }

        // Real 30-day uptime from stored history.
        Instant since = now.minus(UPTIME_WINDOW_DAYS, ChronoUnit.DAYS);
        long total = checks.countSince(e.getId(), since);
        long ups = checks.countUpSince(e.getId(), since);
        double uptime = total > 0 ? (ups * 100.0) / total : 0.0;
        e.setUptimePct30d(Math.round(uptime * 100.0) / 100.0);

        // Real p95 latency (of successful checks) and error rate (of recent checks).
        List<CheckResultEntity> recent = checks.findByServiceIdOrderByCheckedAtDesc(e.getId(), PageRequest.of(0, P95_SAMPLE));
        List<Integer> upLatencies = new ArrayList<>();
        for (CheckResultEntity c : recent) {
            if (c.isUp()) {
                upLatencies.add(c.getLatencyMs());
            }
        }
        if (upLatencies.isEmpty()) {
            e.setLatencyP95Ms(p.latencyMs());
        } else {
            Collections.sort(upLatencies);
            int index = Math.max(0, (int) Math.ceil(0.95 * upLatencies.size()) - 1);
            e.setLatencyP95Ms(upLatencies.get(index));
        }

        int sample = Math.min(ERROR_RATE_SAMPLE, recent.size());
        long failed = recent.stream().limit(sample).filter(c -> !c.isUp()).count();
        double errorRate = sample > 0 ? (failed * 100.0) / sample : 0.0;
        e.setErrorRatePct(Math.round(errorRate * 100.0) / 100.0);

        // Open or resolve an incident from the latest results (newest first).
        List<Boolean> recentUp = recent.stream()
                .limit(IncidentService.PULL_CHECKS_NEEDED)
                .map(CheckResultEntity::isUp)
                .toList();
        incidents.onCheck(e.getId(), e.getName(), outageDescription(e), !e.isMonitored(), recentUp);
    }

    /** One plain sentence saying what is wrong, for the incident description. */
    private static String outageDescription(ServiceEntity e) {
        if (!e.isMonitored()) {
            return e.getName() + " stopped reporting, or reported that it is failing.";
        }
        String target = e.getHealthCheckUrl();
        if ("TCP".equalsIgnoreCase(e.getCheckType())) {
            return "The server at " + target.replaceFirst("^tcp://", "") + " is not accepting connections.";
        }
        return "Requests to " + target + " are failing: no successful response.";
    }

    /** Forget all history and measurements for a service (used when its target changes). */
    public void resetMeasurements(ServiceEntity e) {
        // With the history gone, nothing could ever recover an open incident.
        incidents.resolveOpenFor(e.getId(), "Monitoring of this service was changed or reset.");
        checks.deleteForService(e.getId());
        e.setCheckCount(0);
        e.setUpCount(0);
        e.setStatus("unknown");
        e.setCertificate(null, null);
        e.setLatencyMs(0);
        e.setLatencyP95Ms(0);
        e.setErrorRatePct(0);
        e.setUptimePct30d(0);
        e.setLastCheckedAt(null);
    }
}
