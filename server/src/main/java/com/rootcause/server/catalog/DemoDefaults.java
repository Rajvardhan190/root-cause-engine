package com.rootcause.server.catalog;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * Knows what the ten seeded services looked like originally (from
 * `seed/services.json`), so sample leftovers can be removed from the two
 * built-ins that are now really monitored without erasing real data.
 */
@Component
public class DemoDefaults {

    private final ObjectMapper mapper;
    private Map<String, JsonNode> byId;

    public DemoDefaults(ObjectMapper mapper) {
        this.mapper = mapper;
    }

    private synchronized Map<String, JsonNode> load() {
        if (byId == null) {
            Map<String, JsonNode> map = new HashMap<>();
            try (InputStream in = new ClassPathResource("seed/services.json").getInputStream()) {
                for (JsonNode node : mapper.readTree(in)) {
                    map.put(node.get("id").asText(), node);
                }
            } catch (Exception ex) {
                // No seed file available: restore() then simply does nothing.
            }
            byId = map;
        }
        return byId;
    }

    /**
     * Remove sample leftovers from a service that is now really monitored: the
     * made-up request rate, the sample activity feed, and the sample
     * "last incident" date (only if it still equals the seeded sample value, so
     * a real incident time is never erased). Returns true if anything changed.
     */
    public boolean clearSampleExtras(ServiceEntity e) {
        boolean changed = false;

        if (!e.isPushEnabled() && e.getRequestsPerSec() != 0) {
            e.setRequestsPerSec(0);
            changed = true;
        }

        String activity = e.getRecentActivityJson();
        if (activity != null && !activity.isBlank() && !"[]".equals(activity.trim())) {
            e.setRecentActivityJson("[]");
            changed = true;
        }

        JsonNode node = load().get(e.getId());
        if (node != null && e.getLastIncidentAt() != null) {
            JsonNode sample = node.get("lastIncidentAt");
            if (sample != null && !sample.isNull() && sample.asText().equals(e.getLastIncidentAt())) {
                e.setLastIncidentAt(null);
                changed = true;
            }
        }
        return changed;
    }
}
