package com.rootcause.server.incidents;

/**
 * The incident shape returned to the frontend — matches the TypeScript
 * `Incident` type exactly, so `incidentsApi.ts` can consume it unchanged.
 * `resolvedAt` is null for still-open incidents (the TS field is optional).
 */
public record IncidentDto(
        String id,
        String severity,
        String title,
        String serviceId,
        String serviceName,
        String startedAt,
        String startedAtIso,
        String resolvedAt,
        String workflowStatus,
        String impact,
        String description,
        String source,
        String acknowledgedAt,
        String acknowledgedBy
) {
    public static IncidentDto from(IncidentEntity e) {
        return new IncidentDto(
                e.getId(),
                e.getSeverity(),
                e.getTitle(),
                e.getServiceId(),
                e.getServiceName(),
                e.getStartedAt(),
                e.getStartedAtIso(),
                e.getResolvedAt(),
                e.getWorkflowStatus(),
                e.getImpact(),
                e.getDescription(),
                e.getSource(),
                e.getAcknowledgedAt(),
                e.getAcknowledgedBy()
        );
    }
}
