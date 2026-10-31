package com.rootcause.server.pricing;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;

/**
 * Loads `resources/seed/plans.json` into the `plans` table. New plans are
 * added; for plans already there, the wording (name, tagline, features,
 * button) is refreshed from the file on every start, but the price and the
 * amount charged are kept, so a price changed in the database stays changed.
 */
@Component
public class PlanSeeder implements CommandLineRunner {

    private final PlanRepository repository;
    private final ObjectMapper mapper;

    public PlanSeeder(PlanRepository repository, ObjectMapper mapper) {
        this.repository = repository;
        this.mapper = mapper;
    }

    @Override
    public void run(String... args) throws Exception {
        try (InputStream in = new ClassPathResource("seed/plans.json").getInputStream()) {
            JsonNode array = mapper.readTree(in);
            List<PlanEntity> toSave = new ArrayList<>();
            int order = 0;

            for (JsonNode node : array) {
                String id = node.get("id").asText();
                PlanEntity e = repository.findById(id).orElse(null);
                if (e == null) {
                    e = new PlanEntity();
                    e.setId(id);
                    e.setPrice(node.get("price").asText());
                    e.setAmountPaise(node.get("amountPaise").asLong());
                }
                e.setName(node.get("name").asText());
                e.setTagline(node.get("tagline").asText());
                JsonNode period = node.get("period");
                e.setPeriod(period == null || period.isNull() ? null : period.asText());
                e.setCta(node.get("cta").asText());
                e.setCtaTo(node.get("ctaTo").asText());
                e.setFeatured(node.get("featured").asBoolean());

                List<String> features = new ArrayList<>();
                node.get("features").forEach(f -> features.add(f.asText()));
                e.setFeatures(features);

                e.setDisplayOrder(order++);
                toSave.add(e);
            }

            repository.saveAll(toSave);
        }
    }
}
