package com.rootcause.server.traces;

import com.rootcause.server.logs.AppLogEntity;
import com.rootcause.server.logs.LogRules;
import com.rootcause.server.statuspage.StatusRules;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** 1000 random reports (logs, traces) and project names, checked against the limits the app promises. */
class ReportedDataFuzzTest {

    private static final int RUNS = 1000;
    private static final Instant NOW = Instant.parse("2026-10-23T10:00:00Z");

    private static String text(Random r, int max) {
        if (r.nextInt(8) == 0) {
            return null;
        }
        StringBuilder s = new StringBuilder();
        int len = r.nextInt(max + 1);
        for (int k = 0; k < len; k++) {
            int pick = r.nextInt(10);
            s.appendCodePoint(pick == 0 ? 0x1F600 + r.nextInt(40) : pick == 1 ? ' ' : pick == 2 ? '\n' : 'a' + r.nextInt(26));
        }
        return s.toString();
    }

    private static Integer number(Random r) {
        return switch (r.nextInt(5)) {
            case 0 -> null;
            case 1 -> Integer.MIN_VALUE + r.nextInt(10);
            case 2 -> Integer.MAX_VALUE - r.nextInt(10);
            default -> r.nextInt(20000) - 1000;
        };
    }

    @Test
    void tracesStayWithinTheirLimits() {
        Random r = new Random(21L);
        Set<String> known = Set.of("Database", "backend");
        for (int i = 0; i < RUNS; i++) {
            List<TraceRules.TraceIn> traces = new ArrayList<>();
            int n = r.nextInt(9);
            for (int t = 0; t < n; t++) {
                List<TraceRules.SpanIn> spans = null;
                if (r.nextInt(4) != 0) {
                    spans = new ArrayList<>();
                    int s = r.nextInt(45);
                    for (int k = 0; k < s; k++) {
                        spans.add(r.nextInt(15) == 0 ? null : new TraceRules.SpanIn(text(r, 150),
                                r.nextBoolean() ? "Database" : text(r, 20), number(r), number(r), r.nextBoolean() ? null : r.nextBoolean()));
                    }
                }
                traces.add(r.nextInt(12) == 0 ? null : new TraceRules.TraceIn(text(r, 150), number(r), null, spans));
            }
            List<TraceEntity> out = TraceRules.toEntities("api", traces, NOW, name -> known.contains(name) ? "db" : null);
            assertTrue(out.size() <= TraceRules.MAX_TRACES_PER_REPORT, "run " + i);
            for (TraceEntity t : out) {
                assertTrue(t.getName().length() <= TraceRules.MAX_NAME && !t.getName().isBlank());
                assertTrue(t.getDurationMs() >= 0 && t.getDurationMs() <= 2 * TraceRules.MAX_MS);
                assertTrue(t.getSpansJson().length() < 20000, "fits the column");
                List<TraceRules.Span> spans = TraceRules.parseSpans(t.getSpansJson());
                assertFalse(spans.isEmpty());
                assertTrue(spans.size() <= TraceRules.MAX_SPANS);
                for (TraceRules.Span s : spans) {
                    assertTrue(Set.of("api", "db").contains(s.serviceId()), "only known services: " + s.serviceId());
                    assertTrue(s.startMs() >= 0 && s.durationMs() >= 0);
                    assertTrue(s.startMs() + s.durationMs() <= t.getDurationMs(), "a span fits inside its trace");
                    assertFalse(!s.operation().isEmpty() && Character.isHighSurrogate(
                            s.operation().charAt(s.operation().length() - 1)), "no half emoji");
                }
            }
        }
    }

    @Test
    void logsStayWithinTheirLimits() {
        Random r = new Random(22L);
        for (int i = 0; i < RUNS; i++) {
            List<LogRules.Line> lines = new ArrayList<>();
            int n = r.nextInt(40);
            for (int k = 0; k < n; k++) {
                lines.add(r.nextInt(15) == 0 ? null : new LogRules.Line(text(r, 10), text(r, 1500)));
            }
            List<AppLogEntity> out = LogRules.toEntities("svc", r.nextInt(20) == 0 ? null : lines, NOW);
            assertTrue(out.size() <= LogRules.MAX_PER_REPORT);
            for (AppLogEntity e : out) {
                assertTrue(Set.of("debug", "info", "warn", "error").contains(e.getLevel()));
                assertTrue(e.getMessage().length() <= LogRules.MAX_MESSAGE && !e.getMessage().isBlank());
                assertFalse(Character.isHighSurrogate(e.getMessage().charAt(e.getMessage().length() - 1)), "no half emoji");
            }
        }
    }

    @Test
    void statusPageLinksAreAlwaysClean() {
        Random r = new Random(23L);
        for (int i = 0; i < RUNS; i++) {
            String name = text(r, 90);
            String slug = StatusRules.slugify(name == null ? "" : name);
            assertTrue(slug.matches("^[a-z0-9]+(-[a-z0-9]+)*$"), "'" + slug + "'");
            assertTrue(slug.length() <= 40);
        }
        assertEquals("istanbul-shop", StatusRules.slugify("ISTANBUL Shop"));
    }

    @Test
    void theOverallStatusMatchesTheWorstConnectedPart() {
        Random r = new Random(24L);
        String[] all = {"healthy", "warning", "critical", "unknown", null, "weird"};
        for (int i = 0; i < RUNS; i++) {
            List<String> parts = new ArrayList<>();
            int n = r.nextInt(6);
            for (int k = 0; k < n; k++) {
                parts.add(all[r.nextInt(all.length)]);
            }
            String expected = parts.contains("critical") ? "critical"
                    : parts.contains("warning") ? "warning"
                    : parts.contains("healthy") ? "healthy" : "unknown";
            assertEquals(expected, StatusRules.overall(parts), parts.toString());
        }
    }
}
