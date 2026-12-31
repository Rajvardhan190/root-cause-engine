package com.rootcause.server.incidents;

import com.rootcause.server.catalog.WatchTime;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Optional;
import java.util.function.Supplier;

/**
 * Turns real outages into incidents, automatically.
 *
 *  - OPEN: a service whose recent checks all failed gets one incident
 *    (severity critical, workflow "Investigating"). A service that is checked
 *    by us needs 2 failed checks in a row, so a single blip doesn't count; a
 *    connected app that reports its own failure (or goes silent) counts at once.
 *  - RESOLVE: when the recent checks are all good again, the open incident is
 *    marked Resolved and its duration is added to the description.
 *  - At most one open incident per service at any time.
 *
 * Incidents created here are tagged source "auto"; the seeded demo incidents
 * are tagged "sample" and are never touched.
 */
@Service
public class IncidentService {

    public static final String AUTO = "auto";

    /** Consecutive failed / good checks needed for a service we check ourselves. */
    public static final int PULL_CHECKS_NEEDED = 2;
    /** A connected app's own report is already a deliberate signal, so one is enough. */
    public static final int PUSH_CHECKS_NEEDED = 1;

    private static final int FIRST_NUMBER = 4501; // sample incidents stop before this
    private static final DateTimeFormatter DISPLAY =
            DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm").withZone(ZoneId.systemDefault());

    private final IncidentRepository repository;

    /** Since when the server has been watching without a break (see {@link WatchTime}). */
    private final Supplier<Instant> watchingSince;

    @Autowired
    public IncidentService(IncidentRepository repository, WatchTime watchTime) {
        this(repository, watchTime::since);
    }

    /** For tests: a server that has always been watching. */
    public IncidentService(IncidentRepository repository) {
        this(repository, () -> Instant.EPOCH);
    }

    IncidentService(IncidentRepository repository, Supplier<Instant> watchingSince) {
        this.repository = repository;
        this.watchingSince = watchingSince;
    }

    /**
     * Called after every recorded check.
     *
     * @param recentUp the most recent check results for this service, newest
     *                 first (true = up); only the first few are looked at
     * @param push     true when the service reports by itself (no address we check)
     */
    @Transactional
    public void onCheck(String serviceId, String serviceName, String outageDescription,
                        boolean push, List<Boolean> recentUp) {
        int needed = push ? PUSH_CHECKS_NEEDED : PULL_CHECKS_NEEDED;
        if (recentUp.size() < needed) {
            return;
        }
        boolean allDown = recentUp.subList(0, needed).stream().noneMatch(Boolean::booleanValue);
        boolean allUp = recentUp.subList(0, needed).stream().allMatch(Boolean::booleanValue);

        Optional<IncidentEntity> open = repository.findFirstByServiceIdAndSourceAndResolvedAtIsNull(serviceId, AUTO);

        if (allDown && open.isEmpty()) {
            open(serviceId, serviceName, outageDescription);
        } else if (allUp && open.isPresent()) {
            resolve(open.get(), null);
        }
    }

    /**
     * Close the open incident of a service whose monitoring was removed or
     * changed (so it can't stay "open" forever with nothing left to recover it).
     */
    @Transactional
    public void resolveOpenFor(String serviceId, String reason) {
        repository.findFirstByServiceIdAndSourceAndResolvedAtIsNull(serviceId, AUTO)
                .ifPresent(incident -> resolve(incident, reason));
    }

    /**
     * A finished outage from the past, for the demo company's history (the
     * same shape as one opened and resolved automatically). Returns its id.
     */
    @Transactional
    public String recordPast(String serviceId, String serviceName, String description, Instant start, Instant end) {
        IncidentEntity i = IncidentEntity.blank();
        i.setId(nextId());
        i.setSeverity("critical");
        i.setTitle(serviceName + " is down");
        i.setServiceId(serviceId);
        i.setServiceName(serviceName);
        i.setStartedAt(DISPLAY.format(start));
        i.setStartedAtIso(start.toString());
        i.setResolvedAt(end.toString());
        i.setWorkflowStatus("Resolved");
        i.setImpact("High");
        i.setDescription(description + " Recovered after "
                + Math.max(1, Duration.between(start, end).toMinutes()) + " minutes.");
        i.setDisplayOrder(repository.minDisplayOrder() - 1);
        i.setSource(AUTO);
        repository.save(i);
        return i.getId();
    }

    private void open(String serviceId, String serviceName, String description) {
        Instant now = Instant.now();
        IncidentEntity i = IncidentEntity.blank();
        i.setId(nextId());
        i.setSeverity("critical");
        i.setTitle(serviceName + " is down");
        i.setServiceId(serviceId);
        i.setServiceName(serviceName);
        i.setStartedAt(DISPLAY.format(now));
        i.setStartedAtIso(now.toString());
        i.setResolvedAt(null);
        i.setWorkflowStatus("Investigating");
        i.setImpact("High");
        i.setDescription(description);
        i.setDisplayOrder(repository.minDisplayOrder() - 1);
        i.setSource(AUTO);
        repository.save(i);
    }

    private void resolve(IncidentEntity incident, String reason) {
        Instant now = Instant.now();
        incident.setResolvedAt(now.toString());
        incident.setWorkflowStatus("Resolved");

        String note = reason != null ? reason : recoveryNote(incident, now);
        incident.setDescription(incident.getDescription() + " " + note);
        repository.save(incident);
    }

    /** How long it lasted, and whether that is only an upper limit because we weren't watching the whole time. */
    private String recoveryNote(IncidentEntity incident, Instant now) {
        String duration = describeDuration(incident, now);
        if (startedBefore(incident, watchingSince.get())) {
            return "Recovered after at most " + duration + ". Root-Cause Engine was off or asleep for part of that "
                    + "time, so the exact length isn't known.";
        }
        return "Recovered after " + duration + ".";
    }

    private static boolean startedBefore(IncidentEntity incident, Instant moment) {
        try {
            return Instant.parse(incident.getStartedAtIso()).isBefore(moment);
        } catch (Exception e) {
            return false;
        }
    }

    private static String describeDuration(IncidentEntity incident, Instant end) {
        try {
            long seconds = Math.max(0, Duration.between(Instant.parse(incident.getStartedAtIso()), end).getSeconds());
            if (seconds < 90) {
                return seconds + " seconds";
            }
            long minutes = Math.round(seconds / 60.0);
            if (minutes < 120) {
                return minutes + " minutes";
            }
            return Math.round(minutes / 60.0) + " hours";
        } catch (Exception e) {
            return "a short time";
        }
    }

    /** The last number handed out by this server, so two incidents opened at the same moment never share one. */
    private final java.util.concurrent.atomic.AtomicInteger lastNumber = new java.util.concurrent.atomic.AtomicInteger(0);

    /**
     * "INC-" plus the next free number above every existing one. Two incidents
     * can open at the same moment (a scheduled check and an app's report); the
     * database can't see the other one yet, so the number is also reserved in
     * memory. Without this the second incident would overwrite the first.
     */
    private String nextId() {
        int max = FIRST_NUMBER - 1;
        for (String id : repository.findAllIds()) {
            if (id != null && id.startsWith("INC-")) {
                try {
                    max = Math.max(max, Integer.parseInt(id.substring(4)));
                } catch (NumberFormatException ignored) {
                    // Not a numeric id; skip it.
                }
            }
        }
        final int fromDatabase = max;
        return "INC-" + lastNumber.updateAndGet(last -> Math.max(last, fromDatabase) + 1);
    }
}
