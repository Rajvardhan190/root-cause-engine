package com.rootcause.server.diagnosis;

import com.rootcause.server.incidents.IncidentEntity;
import com.rootcause.server.incidents.IncidentNoteEntity;

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;

/**
 * Writes a first draft of an incident report ("postmortem") in Markdown, from
 * the incident, its automatic analysis and the notes people added. It is a
 * draft to edit, not a finished document: the sections a person must fill in
 * (impact on users, what will change) are left as clear prompts.
 */
public final class PostmortemWriter {

    private PostmortemWriter() {
    }

    public static String write(IncidentEntity incident, Diagnosis diagnosis, List<IncidentNoteEntity> notes,
                               Instant now, ZoneId zone) {
        DateTimeFormatter full = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss").withZone(zone);
        StringBuilder md = new StringBuilder();

        md.append("# Incident report: ").append(oneLine(incident.getTitle())).append("\n\n");
        md.append("_Draft written automatically by Root-Cause Engine on ").append(full.format(now))
                .append(". Check every statement before sharing it._\n\n");

        md.append("## Summary\n\n");
        md.append("| | |\n|---|---|\n");
        md.append("| Incident | ").append(incident.getId()).append(" |\n");
        md.append("| Service | ").append(oneLine(incident.getServiceName())).append(" |\n");
        md.append("| Severity | ").append(incident.getSeverity()).append(" |\n");
        Instant start = parse(incident.getStartedAtIso());
        Instant end = parse(incident.getResolvedAt());
        md.append("| Started | ").append(start == null ? incident.getStartedAt() : full.format(start)).append(" |\n");
        md.append("| Resolved | ").append(end == null ? "not yet" : full.format(end)).append(" |\n");
        if (start != null && end != null) {
            md.append("| Duration | ").append(readable(Duration.between(start, end))).append(" |\n");
        }
        if (incident.getAcknowledgedAt() != null) {
            Instant ack = parse(incident.getAcknowledgedAt());
            md.append("| Acknowledged | ").append(ack == null ? incident.getAcknowledgedAt() : full.format(ack));
            if (start != null && ack != null) {
                md.append(" (").append(readable(Duration.between(start, ack))).append(" after it started)");
            }
            md.append(" |\n");
        }
        md.append("\n").append(oneLine(incident.getDescription())).append("\n\n");

        md.append("## Likely cause (automatic, not guaranteed)\n\n");
        md.append("**").append(oneLine(diagnosis.headline())).append("**\n\n");
        md.append(oneLine(diagnosis.summary())).append("\n\n");
        for (Diagnosis.Cause cause : diagnosis.causes()) {
            md.append("### ").append(oneLine(cause.serviceName())).append(" (")
                    .append(cause.confidence()).append(" confidence, ").append(cause.confidencePct()).append("%)\n\n");
            for (String reason : cause.reasoning()) {
                md.append("- ").append(oneLine(reason)).append("\n");
            }
            md.append("\n");
        }
        if (!diagnosis.affected().isEmpty()) {
            md.append("### Also affected\n\n");
            for (Diagnosis.Affected a : diagnosis.affected()) {
                md.append("- ").append(oneLine(a.serviceName())).append(": ").append(oneLine(a.because())).append("\n");
            }
            md.append("\n");
        }

        md.append("## Timeline\n\n");
        boolean any = false;
        for (Diagnosis.TimelineEntry t : diagnosis.timeline()) {
            Instant at = parse(t.at());
            md.append("- ").append(at == null ? t.at() : full.format(at)).append(": ").append(oneLine(t.text())).append("\n");
            any = true;
        }
        for (IncidentNoteEntity n : notes) {
            md.append("- ").append(full.format(n.getCreatedAt())).append(": note from ").append(n.getAuthor())
                    .append(": ").append(oneLine(n.getText())).append("\n");
            any = true;
        }
        if (!any) {
            md.append("- No timeline entries.\n");
        }
        md.append("\n");

        md.append("## What was tried\n\n");
        boolean anySuggestion = false;
        for (Diagnosis.Cause cause : diagnosis.causes()) {
            for (Suggestion s : cause.suggestions()) {
                if ("check".equals(s.type())) {
                    continue;
                }
                md.append("- [ ] ").append("quick".equals(s.type()) ? "Quick fix: " : "Proper fix: ")
                        .append(oneLine(s.title())).append("\n");
                anySuggestion = true;
            }
        }
        if (!anySuggestion) {
            md.append("- (fill in)\n");
        }
        md.append("\n_Tick what was actually done, and remove the rest._\n\n");

        md.append("## Impact on users\n\n- (fill in: who noticed, what could they not do, for how long)\n\n");
        md.append("## What we will change\n\n- (fill in: what stops this from happening again)\n\n");
        md.append("---\n").append(Diagnosis.DISCLAIMER).append("\n");
        return md.toString();
    }

    static String readable(Duration d) {
        long s = Math.max(0, d.getSeconds());
        if (s < 60) {
            return s + (s == 1 ? " second" : " seconds");
        }
        long m = s / 60;
        if (m < 60) {
            return m + (m == 1 ? " minute" : " minutes");
        }
        long h = m / 60;
        long rest = m % 60;
        return h + (h == 1 ? " hour" : " hours") + (rest > 0 ? " " + rest + (rest == 1 ? " minute" : " minutes") : "");
    }

    /** Keeps user-entered text from breaking the Markdown layout (no new lines, no table pipes). */
    private static String oneLine(String s) {
        return s == null ? "" : s.replace("\r", " ").replace("\n", " ").replace("|", "/").trim();
    }

    private static Instant parse(String iso) {
        try {
            return iso == null ? null : Instant.parse(iso);
        } catch (Exception e) {
            return null;
        }
    }
}
