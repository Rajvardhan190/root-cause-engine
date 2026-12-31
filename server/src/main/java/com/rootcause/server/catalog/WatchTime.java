package com.rootcause.server.catalog;

import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/**
 * Knows since when this server has been watching without a break.
 *
 * While the server is off, or the computer it runs on is asleep, connected
 * apps can't reach it. That silence is ours, not theirs, so it must not be
 * counted as an outage. The start of the current stretch is the moment the
 * server started, or the moment the computer woke up (noticed as a jump in the
 * clock between two looks at it).
 */
@Component
public class WatchTime {

    /** Looks are {@link #LOOK_SECONDS} apart, so a much larger jump means the computer was asleep. */
    static final Duration MAX_GAP = Duration.ofSeconds(30);
    private static final long LOOK_SECONDS = 5;

    /** Its own thread: the shared timer can be held up by slow checks, which would look like a sleep. */
    private final ScheduledExecutorService timer = Executors.newSingleThreadScheduledExecutor(r -> {
        Thread t = new Thread(r, "watch-time");
        t.setDaemon(true);
        return t;
    });

    private Instant since;
    private Instant lastLook;

    public WatchTime() {
        this(Instant.now());
    }

    private WatchTime(Instant start) {
        this.since = start;
        this.lastLook = start;
    }

    static WatchTime startedAt(Instant start) {
        return new WatchTime(start);
    }

    /** Since when the server has been watching without a break. */
    public synchronized Instant since() { // the time is read inside the lock, so it can't seem to go back
        return since(Instant.now());
    }

    synchronized Instant since(Instant now) {
        // A clock that was set back also starts a new stretch: older times can't be compared any more.
        if (now.isBefore(lastLook) || Duration.between(lastLook, now).compareTo(MAX_GAP) > 0) {
            since = now;
        }
        lastLook = now;
        return since;
    }

    @PostConstruct
    void start() {
        timer.scheduleWithFixedDelay(this::since, LOOK_SECONDS, LOOK_SECONDS, TimeUnit.SECONDS);
    }

    @PreDestroy
    void stop() {
        timer.shutdownNow();
    }
}
