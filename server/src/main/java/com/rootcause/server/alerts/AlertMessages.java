package com.rootcause.server.alerts;

import com.rootcause.server.diagnosis.Diagnosis;
import com.rootcause.server.diagnosis.Suggestion;

import java.util.List;

/** Builds the text of alert messages. Plain text with a couple of emoji, so it reads well in chat and email. */
public final class AlertMessages {

    private AlertMessages() {
    }

    /** The facts about an incident that a message needs. */
    public record IncidentInfo(String id, String title, String serviceName, String startedAt) {
    }

    /** The message for a newly opened incident, including the likely cause when one was found. */
    public static String opened(IncidentInfo incident, Diagnosis diagnosis, String link) {
        StringBuilder text = new StringBuilder();
        text.append("🔴 ").append(incident.title()).append(" (").append(incident.id()).append(")\n");

        boolean hasCause = diagnosis != null
                && ("found".equals(diagnosis.state()) || "limited".equals(diagnosis.state()))
                && !diagnosis.causes().isEmpty();

        if (hasCause) {
            Diagnosis.Cause top = diagnosis.causes().get(0);
            text.append(diagnosis.headline()).append(" (").append(top.confidence())
                    .append(" confidence, a best guess)\n");

            if (!diagnosis.affected().isEmpty()) {
                text.append("Also affected: ")
                        .append(join(diagnosis.affected().stream().map(Diagnosis.Affected::serviceName).toList()))
                        .append("\n");
            }
            text.append("Started: ").append(incident.startedAt()).append("\n");

            top.suggestions().stream().filter(s -> "quick".equals(s.type())).findFirst()
                    .ifPresent((Suggestion s) -> text.append("Try first: ").append(s.title())
                            .append(" (possible fix, not guaranteed)\n"));
        } else {
            text.append("We couldn't work out a likely cause yet.\n");
            text.append("Started: ").append(incident.startedAt()).append("\n");
        }

        text.append("Open: ").append(link);
        return text.toString();
    }

    public static String openedSubject(IncidentInfo incident) {
        return "[Alert] " + incident.title();
    }

    /** The message for an incident that has recovered. */
    public static String resolved(IncidentInfo incident, long downSeconds, String link) {
        return "✅ " + incident.serviceName() + " recovered after " + duration(downSeconds)
                + " (" + incident.id() + ")\nOpen: " + link;
    }

    public static String resolvedSubject(IncidentInfo incident) {
        return "[Recovered] " + incident.serviceName();
    }

    public static String test() {
        return "✅ Test alert from Root-Cause Engine. If you can read this, alerts to this channel work.";
    }

    public static String testSubject() {
        return "Root-Cause Engine test alert";
    }

    /** "45 seconds", "3 minutes", "2 hours". */
    public static String duration(long seconds) {
        long s = Math.max(0, seconds);
        if (s < 90) {
            return s + " second" + (s == 1 ? "" : "s");
        }
        long minutes = Math.round(s / 60.0);
        if (minutes < 120) {
            return minutes + " minutes";
        }
        return Math.round(minutes / 60.0) + " hours";
    }

    /** Cuts text to at most {@code max} characters, ending with an ellipsis when it was shortened. */
    public static String truncate(String text, int max) {
        if (text == null || text.length() <= max) {
            return text;
        }
        return com.rootcause.server.web.Text.cut(text, Math.max(0, max - 1)) + "…";
    }

    private static String join(List<String> names) {
        if (names.size() <= 1) {
            return names.isEmpty() ? "" : names.get(0);
        }
        return String.join(", ", names.subList(0, names.size() - 1)) + " and " + names.get(names.size() - 1);
    }
}
