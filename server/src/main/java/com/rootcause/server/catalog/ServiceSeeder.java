package com.rootcause.server.catalog;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;

/**
 * One-time data seeding: on startup, if the `services` table is empty, load
 * the catalog from `resources/seed/services.json` (the same data that used
 * to be the frontend's `services-mock.ts`) and insert it. Idempotent — once
 * the table has rows it does nothing, so restarts are safe and any edits
 * made in the DB are preserved.
 */
@Component
@Order(1) // run before BuiltinServiceConfigurer (@Order(2))
public class ServiceSeeder implements CommandLineRunner {

    private final ServiceRepository repository;
    private final ObjectMapper mapper;

    public ServiceSeeder(ServiceRepository repository, ObjectMapper mapper) {
        this.repository = repository;
        this.mapper = mapper;
    }

    @Override
    public void run(String... args) throws Exception {
        if (repository.count() > 0) {
            return;
        }

        try (InputStream in = new ClassPathResource("seed/services.json").getInputStream()) {
            JsonNode array = mapper.readTree(in);
            List<ServiceEntity> toSave = new ArrayList<>();
            int order = 0;

            for (JsonNode node : array) {
                ServiceEntity e = new ServiceEntity();
                e.setId(node.get("id").asText());
                e.setName(node.get("name").asText());
                e.setCategory(node.get("category").asText());
                e.setDescription(node.get("description").asText());
                e.setStatus(node.get("status").asText());
                e.setUptimePct30d(node.get("uptimePct30d").asDouble());
                e.setLatencyMs(node.get("latencyMs").asInt());
                e.setLatencyP95Ms(node.get("latencyP95Ms").asInt());
                e.setErrorRatePct(node.get("errorRatePct").asDouble());
                e.setRequestsPerSec(node.get("requestsPerSec").asDouble());

                JsonNode last = node.get("lastIncidentAt");
                e.setLastIncidentAt(last == null || last.isNull() ? null : last.asText());

                JsonNode activity = node.get("recentActivity");
                e.setRecentActivityJson(activity == null ? "[]" : activity.toString());

                e.setDisplayOrder(order++);
                toSave.add(e);
            }

            repository.saveAll(toSave);
        }
    }
}
