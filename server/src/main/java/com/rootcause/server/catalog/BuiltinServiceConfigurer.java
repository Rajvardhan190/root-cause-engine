package com.rootcause.server.catalog;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Runs on every startup, just after {@link ServiceSeeder}. Two jobs, both
 * idempotent (safe to run again and again):
 *
 *  1. Mark the ten seeded demo services as builtin, so they can't be deleted
 *     through the API and don't clutter the add/remove Live monitors panel.
 *
 *  2. Turn two of those demo cards into *real* monitors by giving them a
 *     health check — but only if they don't already have one, so any change
 *     made later in the DB is preserved:
 *       - "Authentication Service" -> HTTP check of this backend's own
 *         /api/health endpoint (it really is the auth backend we built).
 *       - "Database" -> TCP port check of the PostgreSQL server.
 *
 * Everything else stays as static demo data. The scheduler then picks these
 * up automatically because they now have a healthCheckUrl.
 */
@Component
@Order(2) // after ServiceSeeder (@Order(1)) so the rows exist on first boot
public class BuiltinServiceConfigurer implements CommandLineRunner {

    /** The ids loaded from seed/services.json — the built-in demo services. */
    private static final Set<String> SEED_IDS = Set.of(
            "api-gateway",
            "authentication-service",
            "checkout-api",
            "payment-service",
            "postgres-primary",
            "user-service",
            "notification-service",
            "inventory-service",
            "order-service",
            "background-worker"
    );

    private static final String AUTH_ID = "authentication-service";
    private static final String DATABASE_ID = "postgres-primary";

    private static final Pattern JDBC_HOST_PORT =
            Pattern.compile("//([^:/]+):(\\d+)");

    private final ServiceRepository repository;
    private final DemoDefaults demoDefaults;
    private final int serverPort;
    private final String datasourceUrl;

    public BuiltinServiceConfigurer(
            ServiceRepository repository,
            DemoDefaults demoDefaults,
            @Value("${server.port:8080}") int serverPort,
            @Value("${spring.datasource.url:}") String datasourceUrl
    ) {
        this.repository = repository;
        this.demoDefaults = demoDefaults;
        this.serverPort = serverPort;
        this.datasourceUrl = datasourceUrl;
    }

    @Override
    @Transactional // one persistence context, so a row looked up twice is the same instance
    public void run(String... args) {
        List<ServiceEntity> changed = new java.util.ArrayList<>();

        // 1. Mark seeded services as builtin.
        for (String id : SEED_IDS) {
            Optional<ServiceEntity> found = repository.findById(id);
            if (found.isPresent() && !found.get().isBuiltin()) {
                ServiceEntity e = found.get();
                e.setBuiltin(true);
                changed.add(e);
            }
        }

        // 2a. Authentication Service -> real HTTP check of our own backend.
        repository.findById(AUTH_ID).ifPresent(e -> {
            if (!e.isMonitored()) {
                e.setHealthCheckUrl("http://localhost:" + serverPort + "/api/health");
                e.setCheckType("HTTP");
                e.setCheckCount(0);
                e.setUpCount(0);
                if (!changed.contains(e)) changed.add(e);
            }
        });

        // 2b. Database -> real TCP port check of PostgreSQL.
        repository.findById(DATABASE_ID).ifPresent(e -> {
            if (!e.isMonitored()) {
                e.setHealthCheckUrl(databaseTcpTarget());
                e.setCheckType("TCP");
                e.setCheckCount(0);
                e.setUpCount(0);
                if (!changed.contains(e)) changed.add(e);
            }
        });

        // 2c. The two built-ins that are really monitored must not carry the
        //     sample request rate / activity feed / incident date from the seed.
        for (String id : List.of(AUTH_ID, DATABASE_ID)) {
            repository.findById(id).ifPresent(e -> {
                if (demoDefaults.clearSampleExtras(e) && !changed.contains(e)) {
                    changed.add(e);
                }
            });
        }

        if (!changed.isEmpty()) {
            repository.saveAll(changed);
        }
    }

    /** Build "tcp://host:port" from the JDBC url, defaulting to localhost:5432. */
    private String databaseTcpTarget() {
        String host = "localhost";
        int port = 5432;
        if (datasourceUrl != null) {
            Matcher m = JDBC_HOST_PORT.matcher(datasourceUrl);
            if (m.find()) {
                host = m.group(1);
                port = Integer.parseInt(m.group(2));
            }
        }
        return "tcp://" + host + ":" + port;
    }
}
