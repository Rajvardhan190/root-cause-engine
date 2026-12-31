package com.rootcause.server.diagnosis;

import com.rootcause.server.diagnosis.Diagnosis.Affected;
import com.rootcause.server.diagnosis.Diagnosis.Cause;
import com.rootcause.server.diagnosis.Diagnosis.TimelineEntry;
import com.rootcause.server.diagnosis.Outages.CheckPoint;
import com.rootcause.server.diagnosis.Outages.Outage;
import com.rootcause.server.diagnosis.SuggestionLibrary.Kind;

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.Deque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.OptionalDouble;
import java.util.Set;

/**
 * Works out the most likely root cause of a failure, by fixed rules.
 *
 * The idea: if several connected parts fail together, look at who depends on
 * whom. A failing part with no failing dependency is a candidate cause. The
 * parts that depend on it and started failing after it are knock-on effects.
 * If a part fails while everything it depends on is healthy, the problem is
 * inside that part itself. Confidence goes up when the order of failures fits
 * the chain, and down when it contradicts it or when something can't be
 * checked.
 *
 * The engine is pure: it takes plain data in and returns a {@link Diagnosis},
 * with no database or clock access, so every rule can be tested exactly.
 */
public final class DiagnosisEngine {

    private DiagnosisEngine() {
    }

    // ---- input ----

    /**
     * One part of a project, with its check history (oldest first).
     *
     * @param connected  false when nothing real is attached (no address, no app)
     * @param pushOnly   true for an app that reports by itself (no address we check)
     * @param errorRatePct the app's last reported error rate (push only)
     */
    public record Node(String id, String name, String role, boolean connected, boolean pushOnly, boolean paused,
                       double errorRatePct, List<CheckPoint> checks, Double peakCpuPct, Double peakMemoryPct) {

        /** A part with no machine readings. */
        public Node(String id, String name, String role, boolean connected, boolean pushOnly, boolean paused,
                    double errorRatePct, List<CheckPoint> checks) {
            this(id, name, role, connected, pushOnly, paused, errorRatePct, checks, null, null);
        }
    }

    /** A machine reading at or above this counts as running out of resources. */
    static final double OVERLOAD_PCT = 90;

    /** "from depends on to". */
    public record Link(String from, String to) {
    }

    /** The incident being explained. {@code end} is null while it is still open. */
    public record IncidentRef(String id, String serviceId, Instant start, Instant end) {
    }

    // ---- tuning ----

    /** Failures this long before the incident opened still count as part of the same event. */
    private static final Duration LOOK_BACK = Duration.ofMinutes(10);
    /** And this long after it closed. */
    private static final Duration LOOK_AHEAD = Duration.ofMinutes(2);
    /** A dependent may look like it failed a little before its dependency because checks run on a timer. */
    private static final Duration ORDER_TOLERANCE = Duration.ofSeconds(30);
    private static final Duration SLOWDOWN_RECENT = Duration.ofMinutes(5);
    private static final Duration SLOWDOWN_BASELINE = Duration.ofMinutes(35);

    // ---- the analysis ----

    public static Diagnosis diagnose(IncidentRef incident, Collection<Node> nodeList, Collection<Link> linkList,
                                     Instant now, ZoneId zone) {
        DateTimeFormatter clock = DateTimeFormatter.ofPattern("HH:mm:ss").withZone(zone);
        String generatedAt = now.toString();

        Map<String, Node> nodes = new LinkedHashMap<>();
        for (Node n : nodeList) {
            nodes.put(n.id(), n);
        }
        Map<String, List<String>> dependsOn = new HashMap<>();
        Map<String, List<String>> dependents = new HashMap<>();
        for (Link l : linkList) {
            if (nodes.containsKey(l.from()) && nodes.containsKey(l.to())) {
                dependsOn.computeIfAbsent(l.from(), k -> new ArrayList<>()).add(l.to());
                dependents.computeIfAbsent(l.to(), k -> new ArrayList<>()).add(l.from());
            }
        }

        Instant windowStart = incident.start().minus(LOOK_BACK);
        Instant windowEnd = incident.end() != null ? incident.end().plus(LOOK_AHEAD) : now;

        // 1. Which parts were failing around the time of the incident?
        Map<String, Outage> failing = new LinkedHashMap<>();
        for (Node n : nodes.values()) {
            if (!n.connected() || n.checks() == null) {
                continue;
            }
            int minDown = n.pushOnly() ? 1 : 2;
            for (Outage o : Outages.find(n.checks(), minDown)) {
                boolean overlaps = !o.start().isAfter(windowEnd) && (o.end() == null || !o.end().isBefore(windowStart));
                if (overlaps) {
                    failing.put(n.id(), o); // the earliest overlapping outage
                    break;
                }
            }
        }

        Node incidentNode = nodes.get(incident.serviceId());
        if (incidentNode == null || !failing.containsKey(incident.serviceId())) {
            return Diagnosis.unclear("There isn't enough check history around the time of this incident to work out "
                    + "a cause. This can happen when the history is older than 30 days, or the monitor was changed.",
                    generatedAt);
        }

        // 2. The cluster: the failing parts joined to this incident through failing links.
        Set<String> cluster = new LinkedHashSet<>();
        Deque<String> queue = new ArrayDeque<>();
        queue.add(incident.serviceId());
        while (!queue.isEmpty()) {
            String id = queue.poll();
            if (!cluster.add(id)) {
                continue;
            }
            for (String next : concat(dependsOn.get(id), dependents.get(id))) {
                if (failing.containsKey(next) && !cluster.contains(next)) {
                    queue.add(next);
                }
            }
        }

        // 3. Candidate causes: failing parts with no failing dependency.
        List<String> roots = new ArrayList<>();
        for (String id : cluster) {
            boolean dependencyFailing = dependsOn.getOrDefault(id, List.of()).stream().anyMatch(cluster::contains);
            if (!dependencyFailing) {
                roots.add(id);
            }
        }
        roots.sort(Comparator.comparing((String id) -> failing.get(id).start()).thenComparing(id -> id));

        // Every failing part depends on another failing part: the connections form a loop (possible in
        // older data). The chain can't decide then, so the part that failed first is taken as the cause.
        boolean loop = roots.isEmpty();
        if (loop) {
            cluster.stream()
                    .min(Comparator.comparing((String id) -> failing.get(id).start()).thenComparing(id -> id))
                    .ifPresent(roots::add);
        }

        boolean chainKnown = !dependsOn.getOrDefault(incident.serviceId(), List.of()).isEmpty()
                || !dependents.getOrDefault(incident.serviceId(), List.of()).isEmpty();

        // 4. Describe each candidate cause.
        List<Cause> causes = new ArrayList<>();
        Map<String, String> becauseOf = new HashMap<>();
        for (String rootId : roots) {
            Node root = nodes.get(rootId);
            Set<String> downstream = reach(rootId, dependents, cluster);
            for (String d : downstream) {
                becauseOf.putIfAbsent(d, rootId);
            }
            causes.add(buildCause(root, downstream, nodes, failing, dependsOn, cluster, clock, now));
        }
        causes.sort(Comparator.comparingInt(Cause::confidencePct).reversed());

        // 5. Who was affected.
        List<Affected> affected = new ArrayList<>();
        for (String id : cluster) {
            if (roots.contains(id)) {
                continue;
            }
            Node n = nodes.get(id);
            Outage o = failing.get(id);
            Node cause = nodes.get(becauseOf.getOrDefault(id, roots.get(0)));
            affected.add(new Affected(n.id(), n.name(), n.role(), o.start().toString(),
                    o.end() == null ? null : o.end().toString(),
                    "It depends on " + directDependencyIn(id, cause.id(), dependsOn, cluster, nodes) + "."));
        }
        affected.sort(Comparator.comparing(Affected::failedAt));

        // 6. Timeline.
        List<TimelineEntry> timeline = new ArrayList<>();
        for (String id : cluster) {
            Node n = nodes.get(id);
            Outage o = failing.get(id);
            timeline.add(new TimelineEntry(o.start().toString(),
                    n.name() + (roots.contains(id) ? " started failing" : " started failing as well"), id));
            if (o.end() != null) {
                timeline.add(new TimelineEntry(o.end().toString(), n.name() + " recovered", id));
            }
        }
        timeline.sort(Comparator.comparing(TimelineEntry::at));

        // 7. Headline and summary.
        String headline;
        String summary;
        Cause top = causes.get(0);
        Node topNode = nodes.get(top.serviceId());
        Outage topOutage = failing.get(top.serviceId());

        if (causes.size() > 1) {
            headline = "Several things are failing at the same time";
            summary = "More than one part failed, and none of them depends on another failing part, so these look like "
                    + "separate problems. The most likely is " + top.serviceName() + " (" + top.confidence()
                    + " confidence). Each one is listed below.";
        } else if (!affected.isEmpty()) {
            headline = "Likely cause: " + top.serviceName();
            summary = knockOnSummary(topNode, topOutage, affected, failing, clock);
        } else {
            headline = "Likely cause: " + top.serviceName() + " itself";
            List<String> healthyDeps = healthyDependencyNames(topNode.id(), dependsOn, nodes, failing);
            if (!healthyDeps.isEmpty()) {
                summary = top.serviceName() + " is failing, but everything it depends on (" + joinNames(healthyDeps)
                        + ") is healthy. That points to a problem inside " + top.serviceName() + " itself.";
            } else if (!chainKnown) {
                summary = top.serviceName() + " is failing, and no connections are set up for it, so we can't see "
                        + "what else is involved. Connect its backend, server or database to get a more certain answer.";
            } else {
                summary = top.serviceName() + " is failing and it is the first part in the chain to do so.";
            }
        }
        if (topOutage.end() != null) {
            summary += " It recovered at " + clock.format(topOutage.end()) + ".";
        }

        if (loop) {
            summary += " Note: the connections between these parts form a loop (each depends on another), so the "
                    + "part that failed first was picked. Remove the wrong connection to get a clearer answer.";
        }

        String state = chainKnown && !loop && top.confidencePct() >= 50 ? "found" : "limited";

        return new Diagnosis(state, headline, summary, causes, affected, timeline, generatedAt,
                Diagnosis.SUGGESTION_NOTE, Diagnosis.DISCLAIMER);
    }

    /**
     * The summary for one cause with knock-on effects. It only says the cause "failed first" when the
     * recorded times show that; otherwise it says what the times do show, and that the connections
     * between the parts are the reason for the answer.
     */
    private static String knockOnSummary(Node cause, Outage causeOutage, List<Affected> affected,
                                         Map<String, Outage> failing, DateTimeFormatter clock) {
        boolean anyBefore = false;
        boolean allAfter = true;
        for (Affected a : affected) {
            Instant start = failing.get(a.serviceId()).start();
            anyBefore |= start.isBefore(causeOutage.start().minus(ORDER_TOLERANCE));
            allAfter &= Duration.between(causeOutage.start(), start).getSeconds() > 0;
        }
        boolean one = affected.size() == 1;
        String names = joinNames(affected.stream().map(Affected::serviceName).toList());
        String depend = names + (one ? " depends" : " depend") + " on it";
        String knockOn = one ? "is most likely a knock-on effect" : "are most likely knock-on effects";
        String at = clock.format(causeOutage.start());

        if (allAfter) {
            return cause.name() + " failed first, at " + at + ". " + depend + " and started failing after it, so "
                    + (one ? "it " : "they ") + knockOn + ". The problem probably started at " + cause.name() + ".";
        }
        if (anyBefore) {
            return cause.name() + " started failing at " + at + ". " + depend + ", but not everything failed in the "
                    + "order we would expect: at least one part started failing before " + cause.name() + ". "
                    + cause.name() + " is still the most likely cause, but check the times below.";
        }
        return cause.name() + " started failing at " + at + ", and " + names + " started failing at about the same "
                + "time. " + depend + ", so " + (one ? "it " : "they ") + knockOn + ". The problem probably started at "
                + cause.name() + ".";
    }

    // ---- one cause ----

    private static Cause buildCause(Node root, Set<String> downstream, Map<String, Node> nodes,
                                    Map<String, Outage> failing, Map<String, List<String>> dependsOn,
                                    Set<String> cluster, DateTimeFormatter clock, Instant now) {
        Outage rootOutage = failing.get(root.id());
        List<String> reasoning = new ArrayList<>();
        int score = 50;

        reasoning.add(root.name() + " started failing at " + clock.format(rootOutage.start())
                + (root.pushOnly() ? " (it stopped reporting or reported failures)." : " (its first failed check)."));

        // Order of failures: did the things that depend on it fail after it?
        int consistent = 0;
        for (String d : downstream) {
            Node dn = nodes.get(d);
            Outage o = failing.get(d);
            boolean after = !o.start().isBefore(rootOutage.start().minus(ORDER_TOLERANCE));
            if (after) {
                consistent++;
            }
            long secs = Duration.between(rootOutage.start(), o.start()).getSeconds();
            String when = secs > 0 ? " " + readable(secs) + " after " + root.name()
                    : after ? " at about the same time" : " " + readable(-secs) + " earlier";
            reasoning.add(dn.name() + " started failing at " + clock.format(o.start()) + "," + when
                    + (after ? ". It depends on the same chain, so this fits." : ", which is BEFORE " + root.name()
                    + ", so it may have failed for its own reason."));
        }
        if (!downstream.isEmpty()) {
            score += 20 + (int) Math.round(10.0 * consistent / downstream.size());
            if (consistent < downstream.size()) {
                score -= 20;
            }
        }

        boolean earliest = true;
        for (String id : cluster) {
            if (!id.equals(root.id()) && failing.get(id).start().isBefore(rootOutage.start())) {
                earliest = false;
            }
        }
        if (earliest && !downstream.isEmpty()) {
            score += 10;
        }

        // What it depends on: healthy ones are ruled out, unconnected ones can't be.
        List<String> healthyDeps = new ArrayList<>();
        List<String> unconnected = new ArrayList<>();
        for (String dep : dependsOn.getOrDefault(root.id(), List.of())) {
            Node dn = nodes.get(dep);
            if (!dn.connected()) {
                unconnected.add(dn.name());
            } else if (!failing.containsKey(dep)) {
                healthyDeps.add(dn.name());
            }
        }
        for (String name : healthyDeps) {
            reasoning.add(root.name() + " depends on " + name + ", which is healthy, so " + name + " is not the cause.");
        }
        if (!unconnected.isEmpty()) {
            reasoning.add(joinNames(unconnected) + " isn't connected to monitoring, so it can't be ruled out.");
            score -= 15;
        }

        boolean leaf = "database".equals(root.role()) || "server".equals(root.role());
        if (leaf) {
            score += 5;
        }
        if (downstream.isEmpty()) {
            if (!healthyDeps.isEmpty()) {
                score = 55 + Math.min(20, 10 * healthyDeps.size());
            } else if (dependsOn.getOrDefault(root.id(), List.of()).isEmpty() && !leaf) {
                score -= 10; // nothing known about what it relies on
            }
        }

        // Was it slowing down before it failed?
        boolean slowed = false;
        if (root.checks() != null) {
            OptionalDouble recent = Outages.averageUpLatency(root.checks(),
                    rootOutage.start().minus(SLOWDOWN_RECENT), rootOutage.start());
            OptionalDouble baseline = Outages.averageUpLatency(root.checks(),
                    rootOutage.start().minus(SLOWDOWN_BASELINE), rootOutage.start().minus(SLOWDOWN_RECENT));
            if (recent.isPresent() && baseline.isPresent() && recent.getAsDouble() > 200
                    && recent.getAsDouble() > 3 * Math.max(baseline.getAsDouble(), 1)) {
                slowed = true;
                reasoning.add(root.name() + " was getting slower before it failed (about "
                        + Math.round(recent.getAsDouble()) + " ms in the 5 minutes before, up from about "
                        + Math.round(baseline.getAsDouble()) + " ms earlier). That points to it being overloaded.");
            }
        }

        // Was the machine running out of CPU or memory around the failure?
        boolean overloaded = false;
        boolean cpuHigh = root.peakCpuPct() != null && root.peakCpuPct() >= OVERLOAD_PCT;
        boolean memHigh = root.peakMemoryPct() != null && root.peakMemoryPct() >= OVERLOAD_PCT;
        if (cpuHigh || memHigh) {
            overloaded = true;
            score += 10;
            reasoning.add("The machine behind " + root.name() + " reported "
                    + (cpuHigh ? "CPU at " + Math.round(root.peakCpuPct()) + "%" : "")
                    + (cpuHigh && memHigh ? " and " : "")
                    + (memHigh ? "memory at " + Math.round(root.peakMemoryPct()) + "%" : "")
                    + " around the time it failed. Running out of resources is a likely reason.");
        }

        if (rootOutage.end() != null) {
            reasoning.add(root.name() + " recovered at " + clock.format(rootOutage.end()) + ", after about "
                    + readable(Duration.between(rootOutage.start(), rootOutage.end()).getSeconds()) + ".");
        } else {
            reasoning.add(root.name() + " is still failing as of " + clock.format(now) + ".");
        }
        if (root.pushOnly() && root.errorRatePct() > 0) {
            reasoning.add("The last report from " + root.name() + " had an error rate of "
                    + Math.round(root.errorRatePct()) + "%.");
        }

        score = Math.max(10, Math.min(95, score));
        String confidence = score >= 75 ? "high" : score >= 50 ? "medium" : "low";

        Kind kind = kindOf(root);
        List<Suggestion> suggestions = new ArrayList<>(SuggestionLibrary.forKind(kind));
        if (slowed) {
            suggestions.addAll(SuggestionLibrary.slowdown());
        }
        if (overloaded) {
            suggestions.addAll(SuggestionLibrary.machineOverloaded());
        }
        if (!unconnected.isEmpty()) {
            suggestions.add(SuggestionLibrary.connectMissing(joinNames(unconnected)));
        }

        return new Cause(root.id(), root.name(), root.role(), score, confidence, kind.name(), reasoning, suggestions);
    }

    /** The kind of failure, from the part's role and how it is checked. */
    static Kind kindOf(Node n) {
        if (n.pushOnly()) {
            return n.errorRatePct() >= 50 ? Kind.APP_ERRORS : Kind.APP_SILENT;
        }
        String role = n.role() == null ? "" : n.role();
        return switch (role) {
            case "database" -> Kind.DATABASE_DOWN;
            case "server" -> Kind.SERVER_UNREACHABLE;
            case "backend" -> Kind.BACKEND_DOWN;
            case "frontend" -> Kind.WEBSITE_DOWN;
            default -> Kind.GENERIC;
        };
    }

    // ---- helpers ----

    /** Everything that depends on {@code start}, directly or through other cluster members. */
    private static Set<String> reach(String start, Map<String, List<String>> dependents, Set<String> cluster) {
        Set<String> seen = new LinkedHashSet<>();
        Deque<String> queue = new ArrayDeque<>();
        queue.add(start);
        while (!queue.isEmpty()) {
            for (String next : dependents.getOrDefault(queue.poll(), List.of())) {
                if (cluster.contains(next) && seen.add(next)) {
                    queue.add(next);
                }
            }
        }
        seen.remove(start);
        return seen;
    }

    /** Name of the part that {@code id} directly depends on inside the failing cluster (falls back to the cause). */
    private static String directDependencyIn(String id, String causeId, Map<String, List<String>> dependsOn,
                                             Set<String> cluster, Map<String, Node> nodes) {
        for (String dep : dependsOn.getOrDefault(id, List.of())) {
            if (cluster.contains(dep)) {
                return nodes.get(dep).name();
            }
        }
        return nodes.get(causeId).name();
    }

    private static List<String> healthyDependencyNames(String id, Map<String, List<String>> dependsOn,
                                                       Map<String, Node> nodes, Map<String, Outage> failing) {
        List<String> names = new ArrayList<>();
        for (String dep : dependsOn.getOrDefault(id, List.of())) {
            Node n = nodes.get(dep);
            if (n.connected() && !failing.containsKey(dep)) {
                names.add(n.name());
            }
        }
        return names;
    }

    private static List<String> concat(List<String> a, List<String> b) {
        Set<String> all = new HashSet<>();
        if (a != null) {
            all.addAll(a);
        }
        if (b != null) {
            all.addAll(b);
        }
        return new ArrayList<>(all);
    }

    /** "A", "A and B", "A, B and C". */
    static String joinNames(List<String> names) {
        if (names.size() <= 1) {
            return names.isEmpty() ? "" : names.get(0);
        }
        return String.join(", ", names.subList(0, names.size() - 1)) + " and " + names.get(names.size() - 1);
    }

    /** "45 seconds", "3 minutes", "2 hours". */
    static String readable(long seconds) {
        long s = Math.max(0, seconds);
        if (s < 90) {
            return s + " second" + (s == 1 ? "" : "s");
        }
        long minutes = Math.round(s / 60.0);
        if (minutes < 120) {
            return minutes + " minutes";
        }
        return String.format(Locale.ROOT, "%d hours", Math.round(minutes / 60.0));
    }
}
