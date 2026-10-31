package com.rootcause.server.catalog;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Rules for the "depends on" chain between services. */
public final class LinkRules {

    private LinkRules() {
    }

    /**
     * True if adding "{@code from} depends on {@code to}" would create a loop,
     * meaning {@code to} already depends (directly or through others) on
     * {@code from}. Loops make "which one failed first" meaningless, so they
     * are not allowed.
     *
     * @param dependsOn for each service id, the ids it depends on today
     */
    public static boolean wouldCreateCycle(String from, String to, Map<String, List<String>> dependsOn) {
        if (from.equals(to)) {
            return true;
        }
        Set<String> seen = new HashSet<>();
        Deque<String> toVisit = new ArrayDeque<>();
        toVisit.push(to);
        while (!toVisit.isEmpty()) {
            String current = toVisit.pop();
            if (current.equals(from)) {
                return true;
            }
            if (seen.add(current)) {
                for (String next : dependsOn.getOrDefault(current, List.of())) {
                    toVisit.push(next);
                }
            }
        }
        return false;
    }
}
