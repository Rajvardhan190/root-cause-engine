package com.rootcause.server.catalog;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.rootcause.server.incidents.IncidentService;
import com.rootcause.server.web.ApiError;
import jakarta.validation.Valid;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

/**
 * Service inventory + monitoring API (requires a valid Bearer token).
 *
 *   GET    /api/services               -> all services (with sparkline trend)
 *   GET    /api/services/{id}          -> one service, or 404
 *   POST   /api/services               -> add a monitor {name, url, checkType?}
 *   PUT    /api/services/{id}          -> edit name / target / check type
 *   DELETE /api/services/{id}          -> remove a monitor (not seed data)
 *   POST   /api/services/{id}/ingest-key   -> connect an app: new secret API key (shown once)
 *   DELETE /api/services/{id}/ingest-key   -> disconnect the app
 *   POST   /api/services/{id}/pause    -> stop checking it
 *   POST   /api/services/{id}/resume   -> start checking it again
 *   POST   /api/services/{id}/check    -> run one real check right now
 *   GET    /api/services/{id}/checks   -> recent check history, newest first
 */
@RestController
@RequestMapping("/api/services")
public class ServiceController {

    private static final int SPARKLINE_POINTS = 24;
    private static final int MAX_HISTORY = 200;

    private final ServiceRepository repository;
    private final CheckResultRepository checks;
    private final MonitorService monitorService;
    private final IncidentService incidents;
    private final ServiceLinkRepository serviceLinks;
    private final ObjectMapper mapper;
    private final com.rootcause.server.logs.AppLogRepository logs;
    private final com.rootcause.server.cleanup.ServiceDataCleaner dataCleaner;
    private final com.rootcause.server.pricing.PlanService plans;

    public ServiceController(ServiceRepository repository, CheckResultRepository checks,
                             MonitorService monitorService, IncidentService incidents,
                             ServiceLinkRepository serviceLinks, ObjectMapper mapper,
                             com.rootcause.server.logs.AppLogRepository logs,
                             com.rootcause.server.cleanup.ServiceDataCleaner dataCleaner,
                             com.rootcause.server.pricing.PlanService plans) {
        this.plans = plans;
        this.dataCleaner = dataCleaner;
        this.logs = logs;
        this.repository = repository;
        this.checks = checks;
        this.monitorService = monitorService;
        this.incidents = incidents;
        this.serviceLinks = serviceLinks;
        this.mapper = mapper;
    }

    /** One entry in the history feed. */
    public record CheckDto(String checkedAt, boolean up, int latencyMs) {
    }

    @GetMapping
    public List<ServiceDto> all() {
        return repository.findAllOwned().stream().map(this::toDto).toList();
    }

    @GetMapping("/{id}")
    public ResponseEntity<ServiceDto> one(@PathVariable String id) {
        return repository.findOwned(id)
                .map(e -> ResponseEntity.ok(toDto(e)))
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<?> create(@Valid @RequestBody MonitorRequest request) {
        // The plan decides how many services an account may have.
        plans.requireRoomForServices(1);
        // "PUSH": nothing for us to check — an app will report in with an API key.
        if ("PUSH".equalsIgnoreCase(request.checkType())) {
            plans.requireFullAccess("Connecting apps and computers");
            ServiceEntity e = newServiceEntity(request.name());
            e.setDescription("Connected app — reports its own data via an API key");
            e.setHealthCheckUrl(null);
            e.setCheckType("HTTP");
            return ResponseEntity.status(HttpStatus.CREATED).body(toDto(repository.save(e)));
        }

        String type;
        String target;
        try {
            type = MonitorTarget.normalizeType(request.checkType());
            target = MonitorTarget.normalizeTarget(type, request.url());
            String blocked = monitorService.targetProblem(target);
            if (blocked != null) {
                return badRequest(blocked);
            }
        } catch (IllegalArgumentException ex) {
            return badRequest(ex.getMessage());
        }

        ServiceEntity e = newServiceEntity(request.name());
        e.setDescription(describe(type, target));
        e.setHealthCheckUrl(target);
        e.setCheckType(type);

        // Run one real check right now so the card shows live data immediately.
        monitorService.check(e);

        ServiceEntity saved = repository.save(e);
        return ResponseEntity.status(HttpStatus.CREATED).body(toDto(saved));
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> update(@PathVariable String id, @RequestBody ServiceUpdateRequest request) {
        Optional<ServiceEntity> found = repository.findOwned(id);
        if (found.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        ServiceEntity e = found.get();

        // Check the settings first, before anything is changed or reset.
        boolean typeSent0 = request.checkType() != null && !request.checkType().isBlank();
        boolean tcp = typeSent0
                ? "TCP".equalsIgnoreCase(request.checkType().trim())
                : "TCP".equalsIgnoreCase(e.getCheckType());
        String settingsProblem = MonitorSettings.problem(
                request.checkIntervalSeconds(), request.expectedStatus(), request.keyword(), tcp);
        if (settingsProblem != null) {
            return badRequest(settingsProblem);
        }
        Double goal = request.uptimeTarget();
        if (goal != null && goal != 0 && (goal.isNaN() || goal < 90 || goal > 99.999)) {
            return badRequest("Pick an uptime goal between 90% and 99.999%.");
        }
        if (goal != null) {
            e.setUptimeTarget(goal == 0 ? null : goal);
        }

        if (request.name() != null) {
            if (request.name().isBlank()) {
                return badRequest("Name can't be empty.");
            }
            if (request.name().trim().length() > 100) {
                return badRequest("Name is too long (100 characters at most).");
            }
            e.setName(request.name().trim());
        }

        boolean urlSent = request.url() != null;
        boolean typeSent = request.checkType() != null && !request.checkType().isBlank();

        if (urlSent && request.url().isBlank()) {
            // Blank target: only a built-in demo service may stop being monitored.
            if (!e.isBuiltin()) {
                return badRequest("A URL is required for a monitor.");
            }
            if (e.isMonitored()) {
                monitorService.resetMeasurements(e);
                e.setHealthCheckUrl(null);
                e.setPaused(false);
                // Now "not connected": resetMeasurements already cleared the numbers.
            }
        } else if (urlSent || typeSent) {
            try {
                String type = typeSent ? MonitorTarget.normalizeType(request.checkType()) : e.getCheckType();
                String raw = urlSent ? request.url() : e.getHealthCheckUrl();
                String target = MonitorTarget.normalizeTarget(type, raw);
                String blocked = monitorService.targetProblem(target);
                if (blocked != null) {
                    return badRequest(blocked);
                }

                boolean changed = !target.equals(e.getHealthCheckUrl()) || !type.equals(e.getCheckType());
                if (changed) {
                    // New target = new history; old numbers would be misleading.
                    monitorService.resetMeasurements(e);
                    e.setHealthCheckUrl(target);
                    e.setCheckType(type);
                    if (!e.isBuiltin()) {
                        e.setDescription(describe(type, target));
                    }
                    if (!e.isPaused()) {
                        monitorService.check(e);
                    }
                }
            } catch (IllegalArgumentException ex) {
                return badRequest(ex.getMessage());
            }
        }

        boolean checkRulesChanged = false;
        if (request.checkIntervalSeconds() != null) {
            e.setCheckIntervalSeconds(request.checkIntervalSeconds());
        }
        if (request.expectedStatus() != null) {
            e.setExpectedStatus(request.expectedStatus() == 0 ? null : request.expectedStatus());
            checkRulesChanged = true;
        }
        if (request.keyword() != null) {
            String keyword = request.keyword().trim();
            e.setKeyword(keyword.isEmpty() ? null : keyword);
            checkRulesChanged = true;
        }
        // A new status code or keyword changes what "up" means, so show the effect right away.
        if (checkRulesChanged && e.isMonitored() && !e.isPaused()) {
            monitorService.check(e);
        }

        return ResponseEntity.ok(toDto(repository.save(e)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable String id) {
        return repository.findOwned(id)
                .map(e -> {
                    // Only user-added monitors can be deleted here — the seeded
                    // demo services are protected, including the ones now wired
                    // to a real health check (Authentication Service, Database).
                    if (e.isBuiltin()) {
                        return ResponseEntity.status(HttpStatus.FORBIDDEN).<Void>build();
                    }
                    repository.delete(e);
                    // Its history, incidents, logs, traces and readings go with it.
                    dataCleaner.deleteAllFor(id);
                    return ResponseEntity.noContent().<Void>build();
                })
                .orElse(ResponseEntity.notFound().build());
    }

    /**
     * Connect an app: generate a new secret API key for this service. The key
     * is returned once and never stored in readable form. Calling this again
     * replaces the key (the old one stops working immediately).
     */
    @PostMapping("/{id}/ingest-key")
    public ResponseEntity<?> createIngestKey(@PathVariable String id) {
        Optional<ServiceEntity> found = repository.findOwned(id);
        if (found.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        plans.requireFullAccess("Connecting apps and computers");
        ServiceEntity e = found.get();
        String key = IngestKeys.generate();
        e.setIngestKeyHash(IngestKeys.hash(key));
        repository.save(e);
        return ResponseEntity.ok(java.util.Map.of("key", key));
    }

    /**
     * Send a plain "I'm alive" heartbeat on behalf of a connected app, so the
     * user can confirm the connection works without running any code. It is
     * recorded like a real report (one check in the history), with no made-up
     * request or error numbers.
     */
    @PostMapping("/{id}/test-report")
    public ResponseEntity<?> testReport(@PathVariable String id) {
        Optional<ServiceEntity> found = repository.findOwned(id);
        if (found.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        if (!found.get().isPushEnabled()) {
            return badRequest("Connect an app first (generate an API key).");
        }
        plans.requireFullAccess("Connecting apps and computers");
        Optional<ServiceEntity> saved = monitorService.applyPush(
                id, new MonitorService.PushReport(null, null, null, null, null, true));
        if (saved.isEmpty()) {
            return badRequest("Monitoring is paused for this service. Resume it first.");
        }
        return ResponseEntity.ok(toDto(saved.get()));
    }

    /** Disconnect an app: its API key stops working. */
    @DeleteMapping("/{id}/ingest-key")
    public ResponseEntity<?> revokeIngestKey(@PathVariable String id) {
        Optional<ServiceEntity> found = repository.findOwned(id);
        if (found.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        ServiceEntity e = found.get();
        e.setIngestKeyHash(null);
        if (!e.isMonitored()) {
            // A push-only app that is disconnected can no longer recover on its own.
            incidents.resolveOpenFor(id, "The app was disconnected.");
        }
        return ResponseEntity.ok(toDto(repository.save(e)));
    }

    @PostMapping("/{id}/pause")
    public ResponseEntity<?> pause(@PathVariable String id) {
        Optional<ServiceEntity> found = repository.findOwned(id);
        if (found.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        ServiceEntity e = found.get();
        if (!e.isMonitored()) {
            return badRequest("This service isn't monitored, so there's nothing to pause.");
        }
        e.setPaused(true);
        // A paused service has no fresh data; don't leave a stale "Healthy".
        e.setStatus("unknown");
        return ResponseEntity.ok(toDto(repository.save(e)));
    }

    @PostMapping("/{id}/resume")
    public ResponseEntity<?> resume(@PathVariable String id) {
        Optional<ServiceEntity> found = repository.findOwned(id);
        if (found.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        ServiceEntity e = found.get();
        if (!e.isMonitored()) {
            return badRequest("This service isn't monitored.");
        }
        e.setPaused(false);
        monitorService.check(e);
        return ResponseEntity.ok(toDto(repository.save(e)));
    }

    @PostMapping("/{id}/check")
    public ResponseEntity<?> checkNow(@PathVariable String id) {
        Optional<ServiceEntity> found = repository.findOwned(id);
        if (found.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        ServiceEntity e = found.get();
        if (!e.isMonitored()) {
            return badRequest("This service isn't monitored yet. Set a URL or port first.");
        }
        if (e.isPaused()) {
            return badRequest("Monitoring is paused. Resume it first.");
        }

        MonitorService.Probe probe = monitorService.probe(
                e.getCheckType(), e.getHealthCheckUrl(), e.getExpectedStatus(), e.getKeyword());
        Optional<ServiceEntity> saved = monitorService.applyIfCurrent(
                id, e.getHealthCheckUrl(), e.getCheckType(), probe);
        if (saved.isEmpty()) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(new ApiError("changed_during_check", "The monitor was changed during the check. Try again."));
        }
        return ResponseEntity.ok(toDto(saved.get()));
    }

    @GetMapping("/{id}/checks")
    public ResponseEntity<List<CheckDto>> history(@PathVariable String id,
                                                  @RequestParam(defaultValue = "50") int limit) {
        if (!repository.ownsService(id)) {
            return ResponseEntity.notFound().build();
        }
        int n = Math.max(1, Math.min(limit, MAX_HISTORY));
        List<CheckDto> list = checks.findByServiceIdOrderByCheckedAtDesc(id, PageRequest.of(0, n)).stream()
                .map(c -> new CheckDto(c.getCheckedAt().toString(), c.isUp(), c.getLatencyMs()))
                .toList();
        return ResponseEntity.ok(list);
    }

    // ------------------------------------------------------------------

    private ServiceDto toDto(ServiceEntity e) {
        List<ServiceDto.TrendPoint> trend = new ArrayList<>();
        if (e.isMonitored() || e.isPushEnabled()) {
            for (CheckResultEntity c : checks.findByServiceIdOrderByCheckedAtDesc(
                    e.getId(), PageRequest.of(0, SPARKLINE_POINTS))) {
                trend.add(new ServiceDto.TrendPoint(c.getLatencyMs(), c.isUp()));
            }
            Collections.reverse(trend); // oldest first, as a chart expects
        }
        return ServiceDto.from(e, mapper, trend);
    }

    /** A blank "unknown" service ready to be filled in (shared by pull and push creation). */
    private ServiceEntity newServiceEntity(String name) {
        return ServiceFactory.newBlank(repository, name);
    }

    private static ResponseEntity<ApiError> badRequest(String message) {
        return ResponseEntity.badRequest().body(new ApiError("invalid_monitor", message));
    }

    private static String describe(String type, String target) {
        return type.equals("TCP")
                ? "Live-monitored port — " + target
                : "Live-monitored website — " + target;
    }
}
