package com.rootcause.server.catalog;

import org.junit.jupiter.api.Test;

import java.time.Instant;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** What counts as "up", which settings are allowed, and when a check is due. */
class MonitorSettingsTest {

    // ---- what counts as up ----

    @Test
    void byDefaultAnyTwoHundredOrThreeHundredIsUp() {
        assertTrue(MonitorService.evaluateHttp(200, null, null, null));
        assertTrue(MonitorService.evaluateHttp(204, null, null, null));
        assertTrue(MonitorService.evaluateHttp(301, null, null, null));
    }

    @Test
    void byDefaultErrorsAreDown() {
        assertFalse(MonitorService.evaluateHttp(404, null, null, null));
        assertFalse(MonitorService.evaluateHttp(500, null, null, null));
        assertFalse(MonitorService.evaluateHttp(199, null, null, null));
    }

    @Test
    void anExpectedStatusMustMatchExactly() {
        assertTrue(MonitorService.evaluateHttp(401, null, 401, null));
        assertFalse(MonitorService.evaluateHttp(200, null, 401, null));
        assertFalse(MonitorService.evaluateHttp(401, null, 200, null));
    }

    @Test
    void aKeywordMustAppearInThePage() {
        assertTrue(MonitorService.evaluateHttp(200, "<h1>Welcome back</h1>", null, "Welcome"));
        assertFalse(MonitorService.evaluateHttp(200, "<h1>Maintenance</h1>", null, "Welcome"));
        assertFalse(MonitorService.evaluateHttp(200, null, null, "Welcome"));
    }

    @Test
    void theKeywordCheckIsCaseSensitive() {
        assertFalse(MonitorService.evaluateHttp(200, "welcome", null, "Welcome"));
    }

    @Test
    void statusAndKeywordMustBothPass() {
        assertFalse(MonitorService.evaluateHttp(500, "Welcome", null, "Welcome"));
        assertFalse(MonitorService.evaluateHttp(200, "Welcome", 201, "Welcome"));
        assertTrue(MonitorService.evaluateHttp(201, "Welcome", 201, "Welcome"));
    }

    @Test
    void aBlankKeywordIsIgnored() {
        assertTrue(MonitorService.evaluateHttp(200, null, null, "   "));
    }

    // ---- allowed settings ----

    @Test
    void allowedIntervalsPass() {
        for (int seconds : new int[] {15, 30, 60, 300, 600, 1800}) {
            assertNull(MonitorSettings.problem(seconds, null, null, false));
        }
    }

    @Test
    void otherIntervalsAreRejected() {
        assertEquals("Check every 15 or 30 seconds, or every 1, 5, 10 or 30 minutes.",
                MonitorSettings.problem(7, null, null, false));
        assertEquals("Check every 15 or 30 seconds, or every 1, 5, 10 or 30 minutes.",
                MonitorSettings.problem(5, null, null, false));
    }

    @Test
    void statusCodesMustBeRealOrZeroToClear() {
        assertNull(MonitorSettings.problem(null, 200, null, false));
        assertNull(MonitorSettings.problem(null, 0, null, false));
        assertEquals("The status code must be between 100 and 599 (for example 200).",
                MonitorSettings.problem(null, 99, null, false));
        assertEquals("The status code must be between 100 and 599 (for example 200).",
                MonitorSettings.problem(null, 600, null, false));
    }

    @Test
    void tooLongKeywordsAreRejected() {
        assertTrue(MonitorSettings.problem(null, null, "x".repeat(201), false).contains("too long"));
    }

    @Test
    void portChecksCannotUseAStatusCodeOrKeyword() {
        String message = "A status code or keyword only applies to website checks, not port checks.";
        assertEquals(message, MonitorSettings.problem(null, 200, null, true));
        assertEquals(message, MonitorSettings.problem(null, null, "hello", true));
        // Clearing is always fine, and the interval applies to port checks too.
        assertNull(MonitorSettings.problem(60, 0, "", true));
    }

    // ---- when a check is due ----

    @Test
    void aServiceThatWasNeverCheckedIsDue() {
        assertTrue(MonitorScheduler.isDue(null, 300, Instant.now()));
    }

    @Test
    void aFifteenSecondServiceIsDueOnEveryTick() {
        Instant now = Instant.parse("2026-10-17T12:00:15Z");
        assertTrue(MonitorScheduler.isDue("2026-10-17T12:00:00Z", 15, now));
        // A tick that lands a second early is still treated as due.
        assertTrue(MonitorScheduler.isDue("2026-10-17T12:00:02Z", 15, now));
    }

    @Test
    void aSlowerServiceIsSkippedUntilItsIntervalPasses() {
        Instant now = Instant.parse("2026-10-17T12:01:00Z");
        assertFalse(MonitorScheduler.isDue("2026-10-17T12:00:30Z", 300, now));
        assertFalse(MonitorScheduler.isDue("2026-10-17T12:00:45Z", 60, now));
        assertTrue(MonitorScheduler.isDue("2026-10-17T11:55:30Z", 300, now));
        assertTrue(MonitorScheduler.isDue("2026-10-17T11:59:59Z", 60, now));
    }

    @Test
    void anUnreadableTimestampIsTreatedAsDue() {
        assertTrue(MonitorScheduler.isDue("not a time", 60, Instant.now()));
    }
}
