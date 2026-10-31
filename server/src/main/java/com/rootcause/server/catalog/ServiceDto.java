package com.rootcause.server.catalog;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.util.List;

/**
 * The service shape returned to the frontend — matches the TypeScript
 * `Service` type exactly, so `servicesApi.ts` can consume it unchanged.
 * `recentActivity` is the stored JSON parsed back into an array. `trend` is
 * the real latency/up history of the last few checks, oldest first, for the
 * card sparklines. `monitored` is true when real data comes in, either by us
 * checking a target (`healthCheckUrl`) or by an app pushing with an API key
 * (`pushEnabled`).
 */
public record ServiceDto(
        String id,
        String name,
        String category,
        String description,
        String status,
        double uptimePct30d,
        int latencyMs,
        int latencyP95Ms,
        double errorRatePct,
        double requestsPerSec,
        String lastIncidentAt,
        JsonNode recentActivity,
        boolean monitored,
        boolean builtin,
        String healthCheckUrl,
        String lastCheckedAt,
        boolean paused,
        String checkType,
        List<TrendPoint> trend,
        boolean pushEnabled,
        String project,
        String role,
        int checkIntervalSeconds,
        Integer expectedStatus,
        String keyword,
        Double cpuPercent,
        Double memoryPercent,
        Double diskPercent,
        String metricsAt,
        /** HTTPS sites: when the security certificate expires, and who issued it. */
        String certExpiresAt,
        String certIssuer,
        /** Uptime goal in percent, or null. */
        Double uptimeTarget
) {
    /** One point of the sparkline: how long a check took, and whether it was up. */
    public record TrendPoint(int latencyMs, boolean up) {
    }

    /**
     * A service that isn't connected to anything real (no address to check and
     * no connected app) has no data. It is returned with a neutral "unknown"
     * status and zeros, never the old sample numbers that may still sit in the
     * database for the pages that haven't been migrated yet.
     */
    public static ServiceDto from(ServiceEntity e, ObjectMapper mapper, List<TrendPoint> trend) {
        boolean connected = e.isMonitored() || e.isPushEnabled();

        JsonNode activity;
        try {
            String json = e.getRecentActivityJson();
            activity = (!connected || json == null || json.isBlank())
                    ? mapper.createArrayNode()
                    : mapper.readTree(json);
        } catch (Exception ex) {
            activity = mapper.createArrayNode();
        }
        return new ServiceDto(
                e.getId(),
                e.getName(),
                e.getCategory(),
                e.getDescription(),
                connected ? e.getStatus() : "unknown",
                connected ? e.getUptimePct30d() : 0,
                connected ? e.getLatencyMs() : 0,
                connected ? e.getLatencyP95Ms() : 0,
                connected ? e.getErrorRatePct() : 0,
                // Only an app that reports its own request counts has a request rate; a checked
                // address doesn't, and old demo numbers must never show up as if they were real.
                connected && e.isPushEnabled() ? e.getRequestsPerSec() : 0,
                connected ? e.getLastIncidentAt() : null,
                activity,
                connected,
                e.isBuiltin(),
                e.getHealthCheckUrl(),
                e.getLastCheckedAt(),
                e.isPaused(),
                e.getCheckType(),
                trend,
                e.isPushEnabled(),
                e.getProject(),
                e.getRole(),
                e.getCheckIntervalSeconds(),
                e.getExpectedStatus(),
                e.getKeyword(),
                connected ? e.getCpuPercent() : null,
                connected ? e.getMemoryPercent() : null,
                connected ? e.getDiskPercent() : null,
                connected ? e.getMetricsAt() : null,
                connected ? e.getCertExpiresAt() : null,
                connected ? e.getCertIssuer() : null,
                e.getUptimeTarget()
        );
    }
}
