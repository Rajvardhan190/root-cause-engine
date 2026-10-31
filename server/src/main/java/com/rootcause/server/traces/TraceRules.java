package com.rootcause.server.traces;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.function.Function;

/** Pure rules for turning reported request traces into safe stored rows. */
public final class TraceRules {

    public static final int MAX_TRACES_PER_REPORT = 5;
    public static final int MAX_SPANS = 30;
    public static final int MAX_NAME = 100;
    public static final int MAX_MS = 3_600_000;
    public static final int RETENTION_DAYS = 7;
    private static final int MAX_JSON = 19000;

    private static final ObjectMapper MAPPER = new ObjectMapper();

    public record SpanIn(String name, String service, Integer startMs, Integer durationMs, Boolean error) {
    }

    public record TraceIn(String name, Integer durationMs, Boolean error, List<SpanIn> spans) {
    }

    /** A cleaned span; {@code serviceId} is already resolved to a real service id. */
    public record Span(String id, String serviceId, String operation, int startMs, int durationMs, String status) {
    }

    private TraceRules() {
    }

    /**
     * @param resolveService turns the service name an app wrote on a span into a real service id,
     *                       or null when it matches nothing (the reporting service is used then)
     */
    public static List<TraceEntity> toEntities(String reportingServiceId, List<TraceIn> incoming, Instant now,
                                               Function<String, String> resolveService) {
        List<TraceEntity> out = new ArrayList<>();
        if (incoming == null) {
            return out;
        }
        for (TraceIn t : incoming) {
            if (out.size() >= MAX_TRACES_PER_REPORT) {
                break;
            }
            if (t == null) {
                continue;
            }
            String name = clean(t.name(), "request");
            boolean failed = Boolean.TRUE.equals(t.error());

            List<Span> spans = new ArrayList<>();
            if (t.spans() != null) {
                for (SpanIn s : t.spans()) {
                    if (spans.size() >= MAX_SPANS) {
                        break;
                    }
                    if (s == null) {
                        continue;
                    }
                    String resolved = s.service() == null ? null : resolveService.apply(s.service().trim());
                    boolean spanFailed = Boolean.TRUE.equals(s.error());
                    failed |= spanFailed;
                    spans.add(new Span(
                            "sp-" + (spans.size() + 1),
                            resolved != null ? resolved : reportingServiceId,
                            clean(s.name(), "operation"),
                            clamp(s.startMs()),
                            clamp(s.durationMs()),
                            spanFailed ? "critical" : "healthy"));
                }
            }
            int total = t.durationMs() != null ? clamp(t.durationMs()) : 0;
            for (Span s : spans) {
                total = Math.max(total, s.startMs() + s.durationMs());
            }
            if (spans.isEmpty()) {
                spans.add(new Span("sp-1", reportingServiceId, name, 0, total, failed ? "critical" : "healthy"));
            }
            String json = toJson(spans);
            if (json == null || json.length() > MAX_JSON) {
                continue;
            }
            out.add(new TraceEntity("tr-" + UUID.randomUUID().toString().substring(0, 12), reportingServiceId, name,
                    now, total, failed, json));
        }
        return out;
    }

    public static List<Span> parseSpans(String json) {
        try {
            return MAPPER.readValue(json, MAPPER.getTypeFactory().constructCollectionType(List.class, Span.class));
        } catch (JsonProcessingException e) {
            return List.of();
        }
    }

    private static String toJson(List<Span> spans) {
        try {
            return MAPPER.writeValueAsString(spans);
        } catch (JsonProcessingException e) {
            return null;
        }
    }

    private static String clean(String value, String fallback) {
        if (value == null || value.isBlank()) {
            return fallback;
        }
        String v = value.trim();
        return com.rootcause.server.web.Text.cut(v, MAX_NAME);
    }

    private static int clamp(Integer ms) {
        return ms == null ? 0 : Math.max(0, Math.min(ms, MAX_MS));
    }
}
