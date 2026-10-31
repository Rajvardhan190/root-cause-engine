package com.rootcause.server.web;

/** Small text helpers shared by everything that shortens what people type or send. */
public final class Text {

    private Text() {
    }

    /**
     * The first {@code max} characters of {@code s}, without ever cutting an
     * emoji (or any other two-part character) in half, which would leave a
     * broken character that some services reject.
     */
    public static String cut(String s, int max) {
        if (s == null || s.length() <= max) {
            return s;
        }
        int end = Math.max(0, max);
        if (end > 0 && Character.isHighSurrogate(s.charAt(end - 1))) {
            end--;
        }
        return s.substring(0, end);
    }
}
