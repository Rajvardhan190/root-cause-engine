package com.rootcause.server.alerts;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Makes one outage send one alert. When a database fails and takes the backend
 * and the website down with it, three incidents open, but they are one story.
 * Incidents that name the same likely cause are grouped; one of them is
 * alerted about, and the others are marked as covered.
 */
public final class AlertPlanner {

    private AlertPlanner() {
    }

    /**
     * An incident waiting to be alerted about.
     *
     * @param causeServiceId the part the analysis named as the likely cause, or
     *                       null if no cause could be worked out
     */
    public record Candidate(String incidentId, String serviceId, Instant startedAt, String causeServiceId) {
        /** What incidents are grouped by: the named cause, or the incident's own part if none. */
        String key() {
            return causeServiceId != null ? causeServiceId : serviceId;
        }
    }

    /** One alert to send ({@code primary}) and the incidents it also covers. */
    public record Group(Candidate primary, List<Candidate> covered) {
    }

    /**
     * Groups candidates by likely cause. The incident of the cause itself is
     * preferred as the one to alert about; otherwise the earliest. Groups are
     * ordered by when their alert-worthy incident started.
     */
    public static List<Group> group(List<Candidate> candidates) {
        Map<String, List<Candidate>> byKey = new LinkedHashMap<>();
        candidates.stream()
                .sorted(Comparator.comparing(Candidate::startedAt))
                .forEach(c -> byKey.computeIfAbsent(c.key(), k -> new ArrayList<>()).add(c));

        List<Group> groups = new ArrayList<>();
        for (Map.Entry<String, List<Candidate>> entry : byKey.entrySet()) {
            List<Candidate> members = entry.getValue();
            Candidate primary = members.stream()
                    .filter(c -> c.serviceId().equals(entry.getKey()))
                    .findFirst()
                    .orElse(members.get(0));
            List<Candidate> covered = new ArrayList<>(members);
            covered.remove(primary);
            groups.add(new Group(primary, covered));
        }
        groups.sort(Comparator.comparing(g -> g.primary().startedAt()));
        return groups;
    }
}
