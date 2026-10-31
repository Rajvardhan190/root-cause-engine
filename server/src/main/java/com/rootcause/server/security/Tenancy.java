package com.rootcause.server.security;

import com.rootcause.server.user.User;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Locale;

/**
 * Who owns the data of the current request. Every account has its own private
 * workspace: its services, incidents, logs, alert channels and status pages are
 * visible only to that account. The owner key is the account's email in lower
 * case (stable, readable in the database, and the same key the admin console
 * shows).
 */
public final class Tenancy {

    private Tenancy() {
    }

    /** The signed-in account's owner key, or null outside a signed-in request (timers, the ingest endpoint). */
    public static String currentOwner() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()) {
            return null;
        }
        Object principal = auth.getPrincipal();
        if (principal instanceof User user) {
            return normalize(user.getEmail());
        }
        String name = auth.getName();
        if (name == null || name.isBlank() || "anonymousUser".equals(name)) {
            return null;
        }
        return normalize(name);
    }

    /** True when {@code owner} is the signed-in account. Unowned data belongs to nobody. */
    public static boolean isCurrent(String owner) {
        String current = currentOwner();
        return current != null && current.equals(owner);
    }

    public static String normalize(String email) {
        return email == null ? null : email.trim().toLowerCase(Locale.ROOT);
    }
}
