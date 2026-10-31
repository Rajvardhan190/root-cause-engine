package com.rootcause.server.catalog;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;

/**
 * The standard "who depends on whom" chain for a website or app project,
 * worked out from which parts the customer filled in:
 *
 *   Website (or App)  ->  Backend  ->  Database
 *                         Backend  ->  Server
 *
 * If a middle part is missing, the front part connects to the next one that
 * exists, so a website with only a database still gets Website -> Database.
 * Roles are "frontend", "app", "backend", "server" and "database".
 */
public final class ProjectChain {

    private ProjectChain() {
    }

    /** "{@code from} depends on {@code to}", by role. */
    public record RolePair(String from, String to) {
    }

    public static List<RolePair> links(Set<String> roles) {
        List<RolePair> pairs = new ArrayList<>();

        String top = roles.contains("frontend") ? "frontend" : roles.contains("app") ? "app" : null;

        if (top != null) {
            String next = roles.contains("backend") ? "backend"
                    : roles.contains("database") ? "database"
                    : roles.contains("server") ? "server"
                    : null;
            if (next != null) {
                pairs.add(new RolePair(top, next));
            }
        }

        if (roles.contains("backend")) {
            if (roles.contains("database")) {
                pairs.add(new RolePair("backend", "database"));
            }
            if (roles.contains("server")) {
                pairs.add(new RolePair("backend", "server"));
            }
        }
        return pairs;
    }
}
