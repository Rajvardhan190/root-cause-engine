package com.rootcause.server.logs;

import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class LogRulesTest {

    private static final Instant NOW = Instant.parse("2026-01-01T00:00:00Z");

    @Test
    void levelsAreNormalised() {
        assertEquals("warn", LogRules.normalizeLevel("WARNING"));
        assertEquals("error", LogRules.normalizeLevel(" Error "));
        assertEquals("info", LogRules.normalizeLevel("loud"));
        assertEquals("info", LogRules.normalizeLevel(null));
    }

    @Test
    void blankLinesAreSkippedAndMessagesTrimmed() {
        List<AppLogEntity> out = LogRules.toEntities("svc", List.of(
                new LogRules.Line("error", "  boom  "),
                new LogRules.Line("info", "   "),
                new LogRules.Line("info", null),
                new LogRules.Line(null, "hello")), NOW);
        assertEquals(2, out.size());
        assertEquals("boom", out.get(0).getMessage());
        assertEquals("info", out.get(1).getLevel());
        assertEquals("svc", out.get(0).getServiceId());
    }

    @Test
    void longMessagesAreCutAndAtMostTwentyLinesKept() {
        List<LogRules.Line> many = new ArrayList<>();
        for (int i = 0; i < 50; i++) {
            many.add(new LogRules.Line("info", "x".repeat(5000)));
        }
        List<AppLogEntity> out = LogRules.toEntities("svc", many, NOW);
        assertEquals(20, out.size());
        assertTrue(out.stream().allMatch(l -> l.getMessage().length() == 1000));
    }

    @Test
    void nullListGivesNothing() {
        assertTrue(LogRules.toEntities("svc", null, NOW).isEmpty());
    }
}
