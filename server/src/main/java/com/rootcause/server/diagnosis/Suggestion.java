package com.rootcause.server.diagnosis;

import java.util.List;

/**
 * One piece of advice for a likely cause. It is a starting point, never a
 * guarantee, and is never run automatically: the app only shows it.
 *
 * @param type     "quick" (brings things back for now), "proper" (removes the
 *                 reason it happened) or "check" (things worth looking at)
 * @param title    short heading
 * @param steps    what to do, in plain English
 * @param commands optional example commands the person may copy and adapt
 * @param note     optional caveat, e.g. that a restart may only help for now
 */
public record Suggestion(String type, String title, List<String> steps, List<String> commands, String note) {
}
