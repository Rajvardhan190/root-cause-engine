package com.rootcause.server.catalog;

import java.net.URI;
import java.util.Locale;

/**
 * Cleans up and validates what a user types as a monitor target, so bad input
 * is rejected with a friendly message instead of silently failing every check.
 *
 *   HTTP: "example.com" -> "https://example.com"  (a web GET is sent)
 *   TCP:  "localhost:5432" -> "tcp://localhost:5432" (a port is opened)
 *
 * Cleaning an already-clean target returns it unchanged.
 */
public final class MonitorTarget {

    /** Longest address accepted (the column holds 2048; descriptions repeat it, so stay well under). */
    public static final int MAX_LENGTH = 500;

    private MonitorTarget() {
    }

    /** Returns "HTTP" or "TCP"; blank/null means HTTP. */
    public static String normalizeType(String raw) {
        if (raw == null || raw.isBlank()) {
            return "HTTP";
        }
        String t = raw.trim().toUpperCase(Locale.ROOT);
        if (!t.equals("HTTP") && !t.equals("TCP")) {
            throw new IllegalArgumentException("Check type must be HTTP or TCP.");
        }
        return t;
    }

    /** Returns the cleaned target, or throws IllegalArgumentException with a user-facing message. */
    public static String normalizeTarget(String type, String raw) {
        if (raw == null || raw.isBlank()) {
            throw new IllegalArgumentException("A URL or address is required.");
        }
        String value = raw.trim();
        if (value.length() > MAX_LENGTH) {
            throw new IllegalArgumentException("That address is too long (" + MAX_LENGTH + " characters at most).");
        }
        if (value.chars().anyMatch(c -> Character.isWhitespace(c) || Character.isISOControl(c))) {
            throw new IllegalArgumentException("An address can't contain spaces or hidden characters.");
        }

        if (type.equals("TCP")) {
            String withoutScheme = value.regionMatches(true, 0, "tcp://", 0, 6) ? value.substring(6) : value;
            try {
                URI uri = URI.create("tcp://" + withoutScheme);
                String path = uri.getRawPath();
                if (uri.getHost() == null || uri.getPort() < 1 || uri.getPort() > 65535
                        || uri.getRawUserInfo() != null || (path != null && !path.isEmpty())
                        || uri.getRawQuery() != null || uri.getRawFragment() != null) {
                    throw new IllegalArgumentException();
                }
                return "tcp://" + uri.getHost() + ":" + uri.getPort();
            } catch (IllegalArgumentException ex) {
                throw new IllegalArgumentException("For a port check, use host:port, for example localhost:5432.");
            }
        }

        boolean hasScheme = value.contains("://");
        boolean http = value.regionMatches(true, 0, "http://", 0, 7) || value.regionMatches(true, 0, "https://", 0, 8);
        if (hasScheme && !http) {
            throw new IllegalArgumentException("Only http:// and https:// website addresses can be checked.");
        }
        if (!http) {
            value = "https://" + value;
        }
        try {
            URI uri = URI.create(value);
            if (uri.getHost() == null || uri.getHost().isBlank()
                    || (uri.getPort() != -1 && (uri.getPort() < 1 || uri.getPort() > 65535))) {
                throw new IllegalArgumentException();
            }
            // Lower-case only the scheme, so "HTTPS://Site" and "https://Site" are the same target.
            String scheme = uri.getScheme().toLowerCase(Locale.ROOT);
            return scheme + value.substring(value.indexOf("://"));
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("That doesn't look like a valid website address.");
        }
    }
}
