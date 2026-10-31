package com.rootcause.server.diagnosis;

import com.rootcause.server.catalog.ServiceRepository;
import com.rootcause.server.incidents.IncidentEntity;
import com.rootcause.server.incidents.IncidentNoteRepository;
import com.rootcause.server.incidents.IncidentRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.time.ZoneId;
import java.util.Map;
import java.util.Optional;

/**
 * The root-cause analysis (requires a valid Bearer token; only for the
 * signed-in account's own incidents and services).
 *
 *   GET /api/incidents/{id}/diagnosis    likely cause of one incident
 *   GET /api/incidents/{id}/postmortem   a draft incident report in Markdown
 *   GET /api/services/{id}/diagnosis     what is wrong with a service right now
 *
 * The result is a best guess from fixed rules, and says so; see {@link Diagnosis}.
 */
@RestController
public class DiagnosisController {

    private final DiagnosisService diagnosis;
    private final IncidentRepository incidents;
    private final IncidentNoteRepository notes;
    private final ServiceRepository services;

    public DiagnosisController(DiagnosisService diagnosis, IncidentRepository incidents,
                               IncidentNoteRepository notes, ServiceRepository services) {
        this.diagnosis = diagnosis;
        this.incidents = incidents;
        this.notes = notes;
        this.services = services;
    }

    @GetMapping("/api/incidents/{id}/diagnosis")
    public ResponseEntity<Diagnosis> forIncident(@PathVariable String id) {
        if (ownedIncident(id).isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        return diagnosis.forIncident(id).map(ResponseEntity::ok).orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/api/incidents/{id}/postmortem")
    public ResponseEntity<Map<String, String>> postmortem(@PathVariable String id) {
        Optional<IncidentEntity> incident = ownedIncident(id);
        Optional<Diagnosis> analysis = incident.isEmpty() ? Optional.empty() : diagnosis.forIncident(id);
        if (incident.isEmpty() || analysis.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        String markdown = PostmortemWriter.write(incident.get(), analysis.get(),
                notes.findByIncidentIdOrderByIdAsc(id), Instant.now(), ZoneId.systemDefault());
        return ResponseEntity.ok(Map.of("markdown", markdown, "fileName", id + "-postmortem.md"));
    }

    @GetMapping("/api/services/{id}/diagnosis")
    public ResponseEntity<Diagnosis> forService(@PathVariable String id) {
        if (!services.ownsService(id)) {
            return ResponseEntity.notFound().build();
        }
        return diagnosis.forService(id).map(ResponseEntity::ok).orElse(ResponseEntity.notFound().build());
    }

    private Optional<IncidentEntity> ownedIncident(String id) {
        return incidents.findById(id).filter(i -> services.ownsService(i.getServiceId()));
    }
}
