package com.rootcause.server.incidents;

import com.rootcause.server.catalog.ServiceRepository;
import com.rootcause.server.live.LiveEvents;
import com.rootcause.server.security.Tenancy;
import com.rootcause.server.web.ApiError;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/**
 * Incident API (requires a valid Bearer token). Only the signed-in account's
 * incidents are visible: those of the services it owns.
 *
 *   GET  /api/incidents                  -> my incidents
 *   GET  /api/incidents?serviceId=xxx    -> incidents for one of my services
 *   GET  /api/incidents/{id}             -> one incident, or 404
 *   POST /api/incidents/{id}/acknowledge -> "I'm on it" (once; the first person is kept)
 *   GET  /api/incidents/{id}/notes       -> notes, oldest first
 *   POST /api/incidents/{id}/notes {text}-> add a note
 */
@RestController
@RequestMapping("/api/incidents")
public class IncidentController {

    public record NoteDto(long id, String author, String text, String createdAt) {
        static NoteDto from(IncidentNoteEntity n) {
            return new NoteDto(n.getId(), n.getAuthor(), n.getText(), n.getCreatedAt().toString());
        }
    }

    public record NoteRequest(String text) {
    }

    private final IncidentRepository repository;
    private final IncidentNoteRepository notes;
    private final ServiceRepository services;
    private final LiveEvents live;
    private final com.rootcause.server.pricing.PlanService plans;

    public IncidentController(IncidentRepository repository, IncidentNoteRepository notes,
                              ServiceRepository services, LiveEvents live,
                              com.rootcause.server.pricing.PlanService plans) {
        this.plans = plans;
        this.repository = repository;
        this.notes = notes;
        this.services = services;
        this.live = live;
    }

    @GetMapping
    public List<IncidentDto> all(@RequestParam(required = false) String serviceId) {
        Set<String> mine = services.ownedIds();
        if (mine.isEmpty()) {
            return List.of();
        }
        // Ask the database for this account's incidents only (not everyone's, filtered here).
        List<IncidentEntity> list = (serviceId == null || serviceId.isBlank())
                ? repository.findByServiceIdInOrderByDisplayOrder(mine)
                : repository.findByServiceIdOrderByDisplayOrder(serviceId);
        // The plan decides how far back the history goes (Free: 7 days).
        java.time.Instant since = plans.incidentHistoryStart();
        return list.stream()
                .filter(i -> mine.contains(i.getServiceId()))
                .filter(i -> since == null || i.getResolvedAt() == null || !startedBefore(i, since))
                .map(IncidentDto::from)
                .toList();
    }

    @GetMapping("/{id}")
    public ResponseEntity<IncidentDto> one(@PathVariable String id) {
        return owned(id)
                .map(e -> ResponseEntity.ok(IncidentDto.from(e)))
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/{id}/acknowledge")
    public ResponseEntity<?> acknowledge(@PathVariable String id) {
        Optional<IncidentEntity> found = owned(id);
        if (found.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        IncidentEntity incident = found.get();
        if (incident.getResolvedAt() != null) {
            return error("This incident is already resolved.");
        }
        if (incident.getAcknowledgedAt() == null) {
            incident.acknowledge(Instant.now().toString(), Tenancy.currentOwner());
            repository.save(incident);
            live.changed();
        }
        return ResponseEntity.ok(IncidentDto.from(incident));
    }

    @GetMapping("/{id}/notes")
    public ResponseEntity<List<NoteDto>> notes(@PathVariable String id) {
        if (owned(id).isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(notes.findByIncidentIdOrderByIdAsc(id).stream().map(NoteDto::from).toList());
    }

    @PostMapping("/{id}/notes")
    public ResponseEntity<?> addNote(@PathVariable String id, @RequestBody NoteRequest request) {
        if (owned(id).isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        String text = request == null || request.text() == null ? "" : request.text().trim();
        if (text.isEmpty()) {
            return error("Write something first.");
        }
        if (text.length() > IncidentNoteEntity.MAX_LENGTH) {
            return error("Notes can be at most " + IncidentNoteEntity.MAX_LENGTH + " characters.");
        }
        IncidentNoteEntity saved = notes.save(
                new IncidentNoteEntity(id, Tenancy.currentOwner(), text, Instant.now()));
        return ResponseEntity.status(HttpStatus.CREATED).body(NoteDto.from(saved));
    }

    private static boolean startedBefore(IncidentEntity i, java.time.Instant since) {
        try {
            return java.time.Instant.parse(i.getStartedAtIso()).isBefore(since);
        } catch (Exception e) {
            return false;
        }
    }

    /** One incident, only if it belongs to one of the signed-in account's services. */
    private Optional<IncidentEntity> owned(String id) {
        return repository.findById(id).filter(i -> services.ownsService(i.getServiceId()));
    }

    private static ResponseEntity<ApiError> error(String message) {
        return ResponseEntity.badRequest().body(new ApiError("invalid_incident", message));
    }
}
