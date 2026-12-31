package com.rootcause.server.catalog;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

/**
 * The background timers (enabled by @EnableScheduling on ServerApplication).
 *
 *  - Every 15 seconds: re-check every monitored, un-paused service. Each
 *    probe runs with no database transaction open; the result is then saved
 *    in a short transaction that is skipped if the service was changed
 *    meanwhile (see MonitorService.applyIfCurrent).
 *  - Every 6 hours: delete check history older than 30 days.
 */
@Component
public class MonitorScheduler {

    private static final int RETENTION_DAYS = 30;

    private final ServiceRepository repository;
    private final CheckResultRepository checks;
    private final MonitorService monitorService;

    private final com.rootcause.server.live.LiveEvents live;
    private final com.rootcause.server.pricing.PlanService plans;
    private final com.rootcause.server.incidents.IncidentService incidents;
    private final WatchTime watchTime;

    public MonitorScheduler(ServiceRepository repository, CheckResultRepository checks, MonitorService monitorService,
                            com.rootcause.server.live.LiveEvents live, com.rootcause.server.pricing.PlanService plans,
                            com.rootcause.server.incidents.IncidentService incidents, WatchTime watchTime) {
        this.watchTime = watchTime;
        this.plans = plans;
        this.incidents = incidents;
        this.live = live;
        this.repository = repository;
        this.checks = checks;
        this.monitorService = monitorService;
    }

    @Scheduled(initialDelay = 5000, fixedDelay = 15000)
    public void checkAll() {
        List<ServiceEntity> monitored = repository.findByHealthCheckUrlIsNotNull();
        Instant now = Instant.now();
        boolean probed = false;
        for (ServiceEntity e : monitored) {
            if (e.isPaused() || !e.isMonitored() || !isDue(e.getLastCheckedAt(), e.getCheckIntervalSeconds(), now)) {
                continue;
            }
            probed = true;
            // Snapshot what we are probing, so a concurrent edit is detected.
            String id = e.getId();
            String target = e.getHealthCheckUrl();
            String type = e.getCheckType();
            MonitorService.Probe probe = monitorService.probe(type, target, e.getExpectedStatus(), e.getKeyword());
            monitorService.applyIfCurrent(id, target, type, probe);
        }
        if (probed) {
            live.changed();
        }
    }

    /**
     * Whether a service is due for its next check. The timer ticks every 15
     * seconds; a service with a longer interval is simply skipped on the ticks
     * in between. A small tolerance stops a 15-second service from being
     * skipped when a tick lands a moment early.
     */
    public static boolean isDue(String lastCheckedAt, int intervalSeconds, Instant now) {
        if (lastCheckedAt == null) {
            return true;
        }
        try {
            long elapsed = Duration.between(Instant.parse(lastCheckedAt), now).getSeconds();
            return elapsed >= intervalSeconds - 2;
        } catch (Exception e) {
            return true;
        }
    }

    /**
     * Connected apps that report on their own (no URL for us to check): if one
     * stops reporting for longer than this, it is marked down. Apps should
     * report at least every 30-60 seconds. Time when this server itself was off
     * or asleep doesn't count (see WatchTime).
     */
    private static final Duration MAX_SILENCE = Duration.ofSeconds(90);

    @Scheduled(initialDelay = 20000, fixedDelay = 15000)
    public void detectSilentApps() {
        java.util.Map<String, Boolean> fullAccess = new java.util.HashMap<>();
        for (ServiceEntity e : repository.findByIngestKeyHashIsNotNull()) {
            if (e.isMonitored()) {
                continue;
            }
            // On the Free plan its reports are not accepted, so silence is expected: show it as
            // "not connected" instead of opening an incident.
            if (e.getOwner() != null && !fullAccess.computeIfAbsent(e.getOwner(), plans::hasFullAccess)) {
                if (!"unknown".equals(e.getStatus())) {
                    e.setStatus("unknown");
                    repository.save(e);
                    incidents.resolveOpenFor(e.getId(), "Connected apps need Pro; this account is on the Free plan.");
                }
                continue;
            }
            // The sample shop reports from inside this server: its silence is ours, never an outage.
            if (e.isSample()) {
                continue;
            }
            monitorService.markStaleIfSilent(e.getId(), MAX_SILENCE, watchTime.since());
        }
    }

    @Scheduled(initialDelay = 60000, fixedDelay = 6 * 60 * 60 * 1000)
    public void pruneOldChecks() {
        checks.deleteOlderThan(Instant.now().minus(RETENTION_DAYS, ChronoUnit.DAYS));
    }
}
