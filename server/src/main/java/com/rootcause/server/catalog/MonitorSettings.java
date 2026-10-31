package com.rootcause.server.catalog;

import java.util.Set;

/** Rules for the per-service check settings (how often, which status code, which keyword). */
public final class MonitorSettings {

    /** Seconds between checks: 15 s, 30 s, 1, 5, 10 and 30 minutes. */
    public static final Set<Integer> ALLOWED_INTERVALS = Set.of(15, 30, 60, 300, 600, 1800);

    private static final int MAX_KEYWORD_LENGTH = 200;

    private MonitorSettings() {
    }

    /**
     * Returns {@code null} when the settings are acceptable, or a plain-English
     * reason why not. Null values mean "not being changed".
     *
     * @param tcp true when the service is a port check (no status code or keyword there)
     */
    public static String problem(Integer intervalSeconds, Integer expectedStatus, String keyword, boolean tcp) {
        if (intervalSeconds != null && !ALLOWED_INTERVALS.contains(intervalSeconds)) {
            return "Check every 15 or 30 seconds, or every 1, 5, 10 or 30 minutes.";
        }
        if (expectedStatus != null && expectedStatus != 0 && (expectedStatus < 100 || expectedStatus > 599)) {
            return "The status code must be between 100 and 599 (for example 200).";
        }
        if (keyword != null && keyword.trim().length() > MAX_KEYWORD_LENGTH) {
            return "The keyword is too long (" + MAX_KEYWORD_LENGTH + " characters at most).";
        }
        boolean settingStatusOrKeyword = (expectedStatus != null && expectedStatus != 0)
                || (keyword != null && !keyword.isBlank());
        if (tcp && settingStatusOrKeyword) {
            return "A status code or keyword only applies to website checks, not port checks.";
        }
        return null;
    }
}
