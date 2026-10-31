package com.rootcause.server.catalog;

import com.rootcause.server.logs.AppLogRepository;
import com.rootcause.server.logs.LogRules;
import com.rootcause.server.logs.MachineSampleEntity;
import com.rootcause.server.logs.MachineSampleRepository;
import com.rootcause.server.signals.SignalEntity;
import com.rootcause.server.traces.TraceRepository;
import com.rootcause.server.traces.TraceRules;
import com.rootcause.server.signals.SignalRepository;
import com.rootcause.server.web.ApiError;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * The door a connected app pushes its real numbers through. No login: the
 * secret API key in the X-Api-Key header IS the credential, and it identifies
 * which service the data belongs to.
 *
 *   POST /api/ingest   (header X-Api-Key: rce_...)
 *   { "latencyMs": 120, "p95LatencyMs": 400, "requests": 300, "errors": 4,
 *     "windowSeconds": 60,
 *     "signals": [ { "type": "DEPLOY", "description": "v2 released", "severity": "info" } ] }
 *
 * Every field is optional; an empty body is a plain heartbeat ("I'm alive").
 * Send one at least every 30-60 seconds — after 90 silent seconds the service
 * is marked down.
 */
@RestController
@RequestMapping("/api/ingest")
public class IngestController {

    private static final int MAX_SIGNALS_PER_REPORT = 10;
    private static final Set<String> SEVERITIES = Set.of("healthy", "warning", "critical", "info", "unknown");
    private static final DateTimeFormatter CLOCK = DateTimeFormatter.ofPattern("HH:mm:ss");
    /** Reports closer together than this are rejected, to protect the database from a runaway client. */
    private static final Duration MIN_INTERVAL = Duration.ofSeconds(1);

    public record IngestSignal(String type, String description, String severity) {
    }

    public record IngestRequest(Integer latencyMs, Integer p95LatencyMs, Long requests, Long errors,
                                Integer windowSeconds, Boolean up, List<IngestSignal> signals,
                                Double cpuPercent, Double memoryPercent, Double diskPercent,
                                List<LogRules.Line> logs, List<TraceRules.TraceIn> traces) {
    }

    /** A percentage is only kept when it is a real number between 0 and 100. */
    static Double percentOrNull(Double v) {
        return v == null || v.isNaN() || v.isInfinite() || v < 0 || v > 100 ? null : Math.round(v * 10) / 10.0;
    }

    private final ServiceRepository services;
    private final MonitorService monitorService;
    private final SignalRepository signals;

    private final AppLogRepository logRepository;
    private final MachineSampleRepository sampleRepository;
    private final com.rootcause.server.live.LiveEvents live;
    private final TraceRepository traceRepository;
    private final com.rootcause.server.pricing.PlanService plans;

    public IngestController(ServiceRepository services, MonitorService monitorService, SignalRepository signals,
                            AppLogRepository logRepository, MachineSampleRepository sampleRepository,
                            com.rootcause.server.live.LiveEvents live, TraceRepository traceRepository,
                            com.rootcause.server.pricing.PlanService plans) {
        this.plans = plans;
        this.traceRepository = traceRepository;
        this.live = live;
        this.sampleRepository = sampleRepository;
        this.logRepository = logRepository;
        this.services = services;
        this.monitorService = monitorService;
        this.signals = signals;
    }

    @PostMapping
    public ResponseEntity<?> ingest(@RequestHeader(value = "X-Api-Key", required = false) String apiKey,
                                    @RequestBody(required = false) IngestRequest body) {
        if (apiKey == null || apiKey.isBlank()) {
            return error(HttpStatus.UNAUTHORIZED, "missing_api_key", "Send your API key in the X-Api-Key header.");
        }
        Optional<ServiceEntity> found = services.findByIngestKeyHash(IngestKeys.hash(apiKey));
        if (found.isEmpty()) {
            return error(HttpStatus.UNAUTHORIZED, "invalid_api_key", "That API key isn't valid.");
        }
        ServiceEntity service = found.get();
        if (service.isPaused()) {
            return ResponseEntity.ok(Map.of("accepted", false, "reason", "Monitoring is paused for this service."));
        }
        // After the trial, connected apps and computers need Pro. Answered like "paused" so agents keep running quietly.
        if (service.getOwner() != null && !plans.hasFullAccess(service.getOwner())) {
            return ResponseEntity.ok(Map.of("accepted", false, "reason",
                    "This account is on the Free plan. Connected apps and computers need Pro: upgrade in the dashboard."));
        }
        if (tooSoon(service)) {
            return error(HttpStatus.TOO_MANY_REQUESTS, "too_frequent", "Send at most one report per second.");
        }

        IngestRequest r = body != null ? body : new IngestRequest(null, null, null, null, null, null, null, null, null, null, null, null);
        Optional<ServiceEntity> saved = monitorService.applyPush(service.getId(), new MonitorService.PushReport(
                r.latencyMs(), r.p95LatencyMs(), r.requests(), r.errors(), r.windowSeconds(), r.up()));
        if (saved.isEmpty()) {
            return ResponseEntity.ok(Map.of("accepted", false, "reason", "Service not available."));
        }

        Double cpu = percentOrNull(r.cpuPercent());
        Double mem = percentOrNull(r.memoryPercent());
        Double disk = percentOrNull(r.diskPercent());
        if (cpu != null || mem != null || disk != null) {
            services.findById(service.getId()).ifPresent(s -> {
                s.setMachineMetrics(cpu, mem, disk, Instant.now().toString());
                services.save(s);
            });
            sampleRepository.save(new MachineSampleEntity(service.getId(), Instant.now(), cpu, mem, disk));
        }

        logRepository.saveAll(LogRules.toEntities(service.getId(), r.logs(), Instant.now()));

        if (r.traces() != null && !r.traces().isEmpty()) {
            // A span may only point at another service of the same account.
            List<ServiceEntity> all = service.getOwner() == null
                    ? List.of(service)
                    : services.findByOwnerOrderByDisplayOrderAsc(service.getOwner());
            traceRepository.saveAll(TraceRules.toEntities(service.getId(), r.traces(), Instant.now(), name ->
                    all.stream()
                            .filter(s -> s.getId().equalsIgnoreCase(name) || s.getName().equalsIgnoreCase(name))
                            .map(ServiceEntity::getId)
                            .findFirst()
                            .orElse(null)));
        }

        live.changed();

        int stored = storeSignals(service.getId(), r.signals());
        return ResponseEntity.ok(Map.of(
                "accepted", true,
                "status", saved.get().getStatus(),
                "signalsStored", stored));
    }

    private boolean tooSoon(ServiceEntity service) {
        if (service.getLastCheckedAt() == null) {
            return false;
        }
        try {
            return Duration.between(Instant.parse(service.getLastCheckedAt()), Instant.now())
                    .compareTo(MIN_INTERVAL) < 0;
        } catch (Exception ex) {
            return false;
        }
    }

    /** Save the app's own events so they show up in Recent Signals, newest first. */
    private int storeSignals(String serviceId, List<IngestSignal> incoming) {
        if (incoming == null || incoming.isEmpty()) {
            return 0;
        }
        int order = signals.minDisplayOrder();
        int stored = 0;
        for (IngestSignal s : incoming) {
            if (stored >= MAX_SIGNALS_PER_REPORT) {
                break;
            }
            if (s == null || s.description() == null || s.description().isBlank()) {
                continue;
            }
            String severity = s.severity() == null ? "info" : s.severity().trim().toLowerCase(Locale.ROOT);
            if (!SEVERITIES.contains(severity)) {
                severity = "info";
            }
            String type = (s.type() == null || s.type().isBlank())
                    ? "APP_EVENT"
                    : truncate(s.type().trim().toUpperCase(Locale.ROOT), 40);
            signals.save(SignalEntity.create(
                    "sig-" + UUID.randomUUID().toString().substring(0, 8),
                    LocalTime.now().format(CLOCK),
                    serviceId,
                    type,
                    truncate(s.description().trim(), 500),
                    severity,
                    --order));
            stored++;
        }
        return stored;
    }

    private static String truncate(String value, int max) {
        return com.rootcause.server.web.Text.cut(value, max);
    }

    private static ResponseEntity<ApiError> error(HttpStatus status, String code, String message) {
        return ResponseEntity.status(status).body(new ApiError(code, message));
    }
}
