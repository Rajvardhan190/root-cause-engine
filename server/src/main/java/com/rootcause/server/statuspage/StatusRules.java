package com.rootcause.server.statuspage;

import java.util.List;

/** Small pure rules for the public status page, kept separate so they can be tested. */
public final class StatusRules {

    private StatusRules() {
    }

    /**
     * The one headline status for a project, from its parts' statuses
     * ("healthy", "warning", "critical", "unknown"). Parts that are not
     * connected ("unknown") are ignored; if nothing is connected the answer is
     * "unknown".
     */
    public static String overall(List<String> partStatuses) {
        boolean anyWarning = false;
        boolean anyHealthy = false;
        for (String s : partStatuses) {
            if ("critical".equals(s)) {
                return "critical";
            }
            if ("warning".equals(s)) {
                anyWarning = true;
            } else if ("healthy".equals(s)) {
                anyHealthy = true;
            }
        }
        if (anyWarning) {
            return "warning";
        }
        return anyHealthy ? "healthy" : "unknown";
    }

    /** "My Shop" -> "my-shop" (letters and digits only, never empty). */
    public static String slugify(String name) {
        String base = name.trim().toLowerCase(java.util.Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-|-$)", "");
        if (base.isBlank()) {
            base = "status";
        }
        return base.length() > 40 ? base.substring(0, 40).replaceAll("-$", "") : base;
    }
}
