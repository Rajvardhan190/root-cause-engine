package com.rootcause.server.cleanup;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.rootcause.server.incidents.IncidentEntity;
import com.rootcause.server.incidents.IncidentRepository;
import com.rootcause.server.signals.SignalRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;

/**
 * Removes the old demo incidents and demo signals that earlier versions seeded,
 * so only real data remains. Runs at every start and does nothing once they
 * are gone. Real incidents (source "auto") and real signals are never touched.
 */
@Component
public class SampleDataCleaner implements CommandLineRunner {

    private final IncidentRepository incidents;
    private final SignalRepository signals;
    private final ObjectMapper mapper;

    public SampleDataCleaner(IncidentRepository incidents, SignalRepository signals, ObjectMapper mapper) {
        this.incidents = incidents;
        this.signals = signals;
        this.mapper = mapper;
    }

    @Override
    public void run(String... args) throws Exception {
        List<IncidentEntity> samples = incidents.findAll().stream()
                .filter(i -> "sample".equals(i.getSource()))
                .toList();
        if (!samples.isEmpty()) {
            incidents.deleteAll(samples);
        }

        List<String> signalIds = new ArrayList<>();
        try (InputStream in = new ClassPathResource("seed/signals.json").getInputStream()) {
            for (JsonNode node : mapper.readTree(in)) {
                signalIds.add(node.get("id").asText());
            }
        }
        signals.deleteAllById(signalIds);
    }
}
