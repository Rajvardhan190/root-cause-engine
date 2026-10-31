package com.rootcause.server.cleanup;

import com.rootcause.server.catalog.ServiceRepository;
import com.rootcause.server.security.Tenancy;
import com.rootcause.server.user.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

/**
 * Before accounts had private workspaces, every service was shared. This hands
 * those older, unowned services to one account, named by LEGACY_OWNER_EMAIL, so
 * nothing is lost. It runs at every start and does nothing once everything has
 * an owner (or when no legacy owner is configured, in which case unowned
 * services stay invisible to everyone but the admin console).
 */
@Component
@org.springframework.core.annotation.Order(1)
public class OwnershipMigrator implements CommandLineRunner {

    private static final Logger LOG = LoggerFactory.getLogger(OwnershipMigrator.class);

    private final ServiceRepository services;
    private final UserRepository users;
    private final String legacyOwner;

    public OwnershipMigrator(ServiceRepository services, UserRepository users,
                             @Value("${app.legacy-owner-email:}") String legacyOwner) {
        this.services = services;
        this.users = users;
        this.legacyOwner = Tenancy.normalize(legacyOwner);
    }

    @Override
    public void run(String... args) {
        if (legacyOwner == null || legacyOwner.isBlank()) {
            return;
        }
        if (users.findByEmail(legacyOwner).isEmpty()) {
            LOG.warn("LEGACY_OWNER_EMAIL is set to {}, but no account has that email yet; older services stay unowned.",
                    legacyOwner);
            return;
        }
        int claimed = services.claimUnowned(legacyOwner);
        if (claimed > 0) {
            LOG.info("Gave {} older services to {}.", claimed, legacyOwner);
        }
    }
}
