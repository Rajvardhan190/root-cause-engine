package com.rootcause.server.traces;

import org.springframework.data.domain.PageRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** The newest request traces apps reported (shape matches the frontend `Trace` type). */
@RestController
@RequestMapping("/api/traces")
public class TraceController {

    public record SpanDto(String id, String serviceId, String operation, int startMs, int durationMs, String status) {
    }

    public record TraceDto(String id, String rootService, String operation, String timestamp, int totalDurationMs,
                           String status, List<SpanDto> spans) {
    }

    private static final int LIMIT = 100;

    private final TraceRepository traces;
    private final com.rootcause.server.catalog.ServiceRepository services;

    private final com.rootcause.server.pricing.PlanService plans;

    public TraceController(TraceRepository traces, com.rootcause.server.catalog.ServiceRepository services,
                           com.rootcause.server.pricing.PlanService plans) {
        this.traces = traces;
        this.services = services;
        this.plans = plans;
    }

    /** Only traces reported by the signed-in account's own services. */
    @GetMapping
    public List<TraceDto> latest(@RequestParam(required = false) String service) {
        plans.requireFullAccess("Traces");
        java.util.Set<String> mine = services.ownedIds();
        if (mine.isEmpty()) {
            return List.of();
        }
        return traces.findByServiceIdInOrderByStartedAtDesc(mine, PageRequest.of(0, LIMIT)).stream()
                .map(t -> new TraceDto(
                        t.getId(), t.getServiceId(), t.getName(), t.getStartedAt().toString(), t.getDurationMs(),
                        t.isFailed() ? "critical" : "healthy",
                        TraceRules.parseSpans(t.getSpansJson()).stream()
                                .map(s -> new SpanDto(s.id(), s.serviceId(), s.operation(), s.startMs(), s.durationMs(), s.status()))
                                .toList()))
                .filter(t -> service == null || service.isBlank()
                        || t.rootService().equals(service) || t.spans().stream().anyMatch(s -> s.serviceId().equals(service)))
                .toList();
    }
}
