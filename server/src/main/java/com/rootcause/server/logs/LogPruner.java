package com.rootcause.server.logs;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

/** Deletes log lines older than the retention period. */
@Component
public class LogPruner {

    private final AppLogRepository logs;

    private final MachineSampleRepository samples;

    private final com.rootcause.server.traces.TraceRepository traces;

    public LogPruner(AppLogRepository logs, MachineSampleRepository samples,
                     com.rootcause.server.traces.TraceRepository traces) {
        this.traces = traces;
        this.logs = logs;
        this.samples = samples;
    }

    @Scheduled(initialDelay = 90000, fixedDelay = 6 * 60 * 60 * 1000)
    public void prune() {
        Instant cutoff = Instant.now().minus(LogRules.RETENTION_DAYS, ChronoUnit.DAYS);
        logs.deleteOlderThan(cutoff);
        samples.deleteOlderThan(cutoff);
        traces.deleteOlderThan(cutoff);
    }
}
