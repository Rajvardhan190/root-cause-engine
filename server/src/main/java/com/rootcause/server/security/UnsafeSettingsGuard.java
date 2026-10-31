package com.rootcause.server.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.util.Set;

/**
 * Refuses to start when a local-only convenience is switched on for a server
 * other people can reach:
 *
 *  - RESET_CODE_IN_RESPONSE shows password-reset codes on screen, so anyone
 *    who knows an email could take over that account;
 *  - ALLOW_PRIVATE_TARGETS lets monitors reach the server's own network.
 *
 * "Reachable by others" means PUBLIC_URL is not a localhost address.
 */
@Component
public class UnsafeSettingsGuard {

    private static final Set<String> LOCAL_HOSTS = Set.of("localhost", "127.0.0.1", "[::1]", "::1");

    public UnsafeSettingsGuard(@Value("${app.auth.reset-code-in-response}") boolean codesOnScreen,
                               @Value("${app.monitor.allow-private-targets}") boolean privateTargets,
                               @Value("${app.public-url}") String publicUrl) {
        String problem = problem(codesOnScreen, privateTargets, publicUrl);
        if (problem != null) {
            throw new IllegalStateException(problem);
        }
    }

    static String problem(boolean codesOnScreen, boolean privateTargets, String publicUrl) {
        if (isLocal(publicUrl)) {
            return null;
        }
        if (codesOnScreen) {
            return "RESET_CODE_IN_RESPONSE=true is only allowed when PUBLIC_URL is a localhost address. "
                    + "On a server, set it to false and configure SMTP so reset codes are emailed.";
        }
        if (privateTargets) {
            return "ALLOW_PRIVATE_TARGETS=true is only allowed when PUBLIC_URL is a localhost address. "
                    + "On a server, set it to false.";
        }
        return null;
    }

    static boolean isLocal(String url) {
        try {
            String host = URI.create(url == null ? "" : url.trim()).getHost();
            return host != null && LOCAL_HOSTS.contains(host.toLowerCase(java.util.Locale.ROOT));
        } catch (IllegalArgumentException e) {
            return false;
        }
    }
}
