package com.rootcause.server.catalog;

/**
 * Request body for PUT /api/services/{id}. Every field is optional; only the
 * ones sent are changed. Sending a blank `url` on a built-in demo service
 * turns its monitoring off (back to demo data).
 */
public record ServiceUpdateRequest(
        String name,
        String url,
        String checkType,
        /** Seconds between checks: 15, 30, 60, 300, 600 or 1800. */
        Integer checkIntervalSeconds,
        /** Website checks: the status code that counts as up; 0 clears it. */
        Integer expectedStatus,
        /** Website checks: a word the page must contain; blank clears it. */
        String keyword,
        /** Uptime goal in percent, from 90 to 99.999; 0 clears it. */
        Double uptimeTarget
) {
}
