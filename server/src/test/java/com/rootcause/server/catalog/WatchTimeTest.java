package com.rootcause.server.catalog;

import org.junit.jupiter.api.Test;

import java.time.Instant;

import static org.junit.jupiter.api.Assertions.assertEquals;

class WatchTimeTest {

    private static final Instant T0 = Instant.parse("2026-12-31T06:00:00Z");

    @Test
    void regularLooksKeepTheSameStart() {
        WatchTime watch = WatchTime.startedAt(T0);
        for (int s = 5; s <= 600; s += 5) {
            assertEquals(T0, watch.since(T0.plusSeconds(s)));
        }
    }

    @Test
    void aLongJumpMeansTheComputerWasAsleepSoWatchingStartsAgain() {
        WatchTime watch = WatchTime.startedAt(T0);
        watch.since(T0.plusSeconds(5));
        Instant wokeUp = T0.plusSeconds(3600);
        assertEquals(wokeUp, watch.since(wokeUp));
        assertEquals(wokeUp, watch.since(wokeUp.plusSeconds(5)), "and stays there while awake");
    }

    @Test
    void aClockSetBackStartsAgain() {
        WatchTime watch = WatchTime.startedAt(T0);
        Instant earlier = T0.minusSeconds(600);
        assertEquals(earlier, watch.since(earlier));
    }
}
