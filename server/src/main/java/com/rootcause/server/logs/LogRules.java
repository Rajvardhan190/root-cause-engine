package com.rootcause.server.logs;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** Pure rules for turning reported log lines into safe stored rows. */
public final class LogRules {

    public static final int MAX_PER_REPORT = 20;
    public static final int MAX_MESSAGE = 1000;
    public static final int RETENTION_DAYS = 7;
    private static final Set<String> LEVELS = Set.of("debug", "info", "warn", "error");

    public record Line(String level, String message) {
    }

    private LogRules() {
    }

    /** "warning" counts as warn, unknown or missing levels count as info. */
    public static String normalizeLevel(String level) {
        if (level == null) {
            return "info";
        }
        String l = level.trim().toLowerCase(Locale.ROOT);
        if (l.equals("warning")) {
            l = "warn";
        }
        return LEVELS.contains(l) ? l : "info";
    }

    /** Keeps at most 20 non-blank lines, trims them and cuts long messages. */
    public static List<AppLogEntity> toEntities(String serviceId, List<Line> lines, Instant now) {
        List<AppLogEntity> out = new ArrayList<>();
        if (lines == null) {
            return out;
        }
        for (Line line : lines) {
            if (out.size() >= MAX_PER_REPORT) {
                break;
            }
            if (line == null || line.message() == null || line.message().isBlank()) {
                continue;
            }
            String msg = line.message().trim();
            if (msg.length() > MAX_MESSAGE) {
                msg = com.rootcause.server.web.Text.cut(msg, MAX_MESSAGE);
            }
            out.add(new AppLogEntity(serviceId, normalizeLevel(line.level()), msg, now));
        }
        return out;
    }
}
