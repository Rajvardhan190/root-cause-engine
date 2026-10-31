package com.rootcause.server.diagnosis;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.OptionalDouble;

/** Turns a service's raw check history into outages: stretches where it was down. */
public final class Outages {

    private Outages() {
    }

    /** One real health check: when, whether it was up, and how long it took. */
    public record CheckPoint(Instant at, boolean up, int latencyMs) {
    }

    /**
     * A stretch of failed checks. {@code end} is the time of the first good
     * check after it (the recovery), or null if it is still going.
     */
    public record Outage(Instant start, Instant end, int downChecks) {
        public boolean ongoing() {
            return end == null;
        }
    }

    /**
     * Finds every outage in a history that is sorted oldest first. A run of
     * failed checks only counts when it has at least {@code minDownChecks}
     * checks, so a single dropped check (a blip) is not treated as an outage.
     */
    public static List<Outage> find(List<CheckPoint> chronological, int minDownChecks) {
        List<Outage> outages = new ArrayList<>();
        Instant runStart = null;
        int runLength = 0;

        for (CheckPoint c : chronological) {
            if (!c.up()) {
                if (runStart == null) {
                    runStart = c.at();
                }
                runLength++;
            } else {
                if (runStart != null && runLength >= minDownChecks) {
                    outages.add(new Outage(runStart, c.at(), runLength));
                }
                runStart = null;
                runLength = 0;
            }
        }
        if (runStart != null && runLength >= minDownChecks) {
            outages.add(new Outage(runStart, null, runLength));
        }
        return outages;
    }

    /** Average response time of the successful checks in [from, to), if there were any. */
    public static OptionalDouble averageUpLatency(List<CheckPoint> checks, Instant from, Instant to) {
        return checks.stream()
                .filter(c -> c.up() && !c.at().isBefore(from) && c.at().isBefore(to))
                .mapToInt(CheckPoint::latencyMs)
                .average();
    }
}
