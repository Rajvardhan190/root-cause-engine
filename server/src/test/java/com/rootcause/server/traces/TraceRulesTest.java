package com.rootcause.server.traces;

import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class TraceRulesTest {

    private static final Instant NOW = Instant.parse("2026-01-01T00:00:00Z");

    private static String resolve(String name) {
        return name.equalsIgnoreCase("database") ? "db-1" : null;
    }

    @Test
    void spanServicesAreResolvedAndUnknownOnesFallBackToTheReporter() {
        var trace = new TraceRules.TraceIn("GET /cart", 120, false, List.of(
                new TraceRules.SpanIn("handler", "Database", 0, 50, false),
                new TraceRules.SpanIn("render", "mystery", 50, 70, false)));
        List<TraceEntity> out = TraceRules.toEntities("api", List.of(trace), NOW, TraceRulesTest::resolve);

        assertEquals(1, out.size());
        List<TraceRules.Span> spans = TraceRules.parseSpans(out.get(0).getSpansJson());
        assertEquals("db-1", spans.get(0).serviceId());
        assertEquals("api", spans.get(1).serviceId());
        assertEquals("api", out.get(0).getServiceId());
    }

    @Test
    void aFailedSpanFailsTheTraceAndTotalCoversTheSpans() {
        var trace = new TraceRules.TraceIn("pay", 10, null, List.of(
                new TraceRules.SpanIn("charge", null, 20, 300, true)));
        TraceEntity t = TraceRules.toEntities("api", List.of(trace), NOW, TraceRulesTest::resolve).get(0);

        assertTrue(t.isFailed());
        assertEquals(320, t.getDurationMs());
        assertEquals("critical", TraceRules.parseSpans(t.getSpansJson()).get(0).status());
    }

    @Test
    void aTraceWithoutSpansGetsOneSpanOfItsOwn() {
        TraceEntity t = TraceRules.toEntities("api", List.of(new TraceRules.TraceIn("ping", 40, false, null)), NOW,
                TraceRulesTest::resolve).get(0);
        List<TraceRules.Span> spans = TraceRules.parseSpans(t.getSpansJson());
        assertEquals(1, spans.size());
        assertEquals(40, spans.get(0).durationMs());
        assertFalse(t.isFailed());
    }

    @Test
    void limitsAreEnforced() {
        List<TraceRules.TraceIn> many = new ArrayList<>();
        for (int i = 0; i < 9; i++) {
            List<TraceRules.SpanIn> spans = new ArrayList<>();
            for (int j = 0; j < 80; j++) {
                spans.add(new TraceRules.SpanIn("s", null, 0, 5, false));
            }
            many.add(new TraceRules.TraceIn("t", 5, false, spans));
        }
        List<TraceEntity> out = TraceRules.toEntities("api", many, NOW, TraceRulesTest::resolve);
        assertEquals(5, out.size());
        assertEquals(30, TraceRules.parseSpans(out.get(0).getSpansJson()).size());
    }

    @Test
    void absurdTimesAreClamped() {
        TraceEntity t = TraceRules.toEntities("api",
                List.of(new TraceRules.TraceIn("x", Integer.MAX_VALUE, false, null)), NOW, TraceRulesTest::resolve).get(0);
        assertEquals(3_600_000, t.getDurationMs());
    }
}
