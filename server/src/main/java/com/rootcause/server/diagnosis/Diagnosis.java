package com.rootcause.server.diagnosis;

import java.util.List;

/**
 * The engine's answer for one incident (or one failing service): what most
 * likely went wrong, how sure it is, what the evidence is, what else was
 * affected, and what to try. It is a best guess made by fixed rules from the
 * real check history and the dependency chain, and says so.
 *
 * @param state "found" (a likely cause was worked out), "limited" (a cause was
 *              found but the chain is incomplete), "unclear" (not enough
 *              history), "healthy" (nothing is wrong right now), or "sample"
 *              (a demo incident with no real data)
 */
public record Diagnosis(
        String state,
        String headline,
        String summary,
        List<Cause> causes,
        List<Affected> affected,
        List<TimelineEntry> timeline,
        String generatedAt,
        String suggestionNote,
        String disclaimer
) {

    /** What to show next to every suggestion. */
    public static final String SUGGESTION_NOTE =
            "Possible fix (not guaranteed). This is a common solution for this kind of problem. "
                    + "Your situation may be different, so treat it as a starting point.";

    /** Shown once under the whole analysis. */
    public static final String DISCLAIMER =
            "This analysis is generated automatically from monitoring data and is not guaranteed to be correct. "
                    + "Always review it before making changes to your systems.";

    /**
     * One likely cause.
     *
     * @param confidencePct 10 to 95
     * @param confidence    "high" (75 and over), "medium" (50 to 74) or "low"
     * @param kind          the kind of failure, e.g. DATABASE_DOWN
     * @param reasoning     the evidence, in plain English, oldest first
     */
    public record Cause(String serviceId, String serviceName, String role, int confidencePct, String confidence,
                        String kind, List<String> reasoning, List<Suggestion> suggestions) {
    }

    /** A part that was knocked over by a cause (or is a separate, unrelated problem). */
    public record Affected(String serviceId, String serviceName, String role, String failedAt, String recoveredAt,
                           String because) {
    }

    /** One event on the timeline of the failure. */
    public record TimelineEntry(String at, String text, String serviceId) {
    }

    private static Diagnosis simple(String state, String headline, String summary, String now) {
        return new Diagnosis(state, headline, summary, List.of(), List.of(), List.of(), now, SUGGESTION_NOTE, DISCLAIMER);
    }

    public static Diagnosis sample(String now) {
        return simple("sample", "Sample incident",
                "This is a sample incident, so there is no real monitoring data to analyze. Incidents that open "
                        + "automatically from a real outage get a full analysis here.", now);
    }

    public static Diagnosis healthy(String now) {
        return simple("healthy", "No problem right now",
                "Nothing is failing at the moment, so there is nothing to analyze.", now);
    }

    public static Diagnosis unclear(String summary, String now) {
        return simple("unclear", "Not enough information to say", summary, now);
    }
}
