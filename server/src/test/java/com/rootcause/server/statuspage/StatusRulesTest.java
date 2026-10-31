package com.rootcause.server.statuspage;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class StatusRulesTest {

    @Test
    void anyDownPartMakesTheProjectDown() {
        assertEquals("critical", StatusRules.overall(List.of("healthy", "critical", "warning")));
    }

    @Test
    void aSlowPartMakesItDegradedWhenNothingIsDown() {
        assertEquals("warning", StatusRules.overall(List.of("healthy", "warning")));
    }

    @Test
    void allHealthyIsHealthy() {
        assertEquals("healthy", StatusRules.overall(List.of("healthy", "healthy")));
    }

    @Test
    void notConnectedPartsAreIgnored() {
        assertEquals("healthy", StatusRules.overall(List.of("healthy", "unknown")));
    }

    @Test
    void nothingConnectedIsUnknown() {
        assertEquals("unknown", StatusRules.overall(List.of("unknown", "unknown")));
        assertEquals("unknown", StatusRules.overall(List.of()));
    }

    @Test
    void slugsAreReadableAndNeverEmpty() {
        assertEquals("my-shop", StatusRules.slugify("My Shop"));
        assertEquals("raj-s-app-v2", StatusRules.slugify("  Raj's App (v2)!  "));
        assertEquals("status", StatusRules.slugify("!!!"));
    }

    @Test
    void longNamesAreShortenedWithoutATrailingDash() {
        String slug = StatusRules.slugify("a".repeat(39) + " bbbbbbbb");
        assertTrue(slug.length() <= 40);
        assertTrue(!slug.endsWith("-"));
    }
}
