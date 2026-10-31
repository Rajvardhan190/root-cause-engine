package com.rootcause.server.alerts;

import com.rootcause.server.alerts.AlertService.ChannelRequest;
import com.rootcause.server.alerts.AlertService.SendResult;
import com.rootcause.server.security.Tenancy;
import com.rootcause.server.web.ApiError;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Optional;

/**
 * Alert channels and history (requires a valid Bearer token).
 *
 *   GET    /api/alerts/config                 is email set up? what link goes in messages?
 *   GET    /api/alerts/channels               every channel (secrets shown masked only)
 *   POST   /api/alerts/channels               add one (Discord, Telegram or email)
 *   PUT    /api/alerts/channels/{id}          switch on or off
 *   DELETE /api/alerts/channels/{id}          remove it
 *   POST   /api/alerts/channels/{id}/test     send a test message now
 *   GET    /api/alerts/history?limit=         recent alert decisions
 *
 * Channels are private to the account that added them, and only that
 * account's incidents are sent to them. Secrets are encrypted at rest and
 * never returned: only a masked hint is.
 */
@RestController
@RequestMapping("/api/alerts")
public class AlertController {

    private static final int MAX_HISTORY = 200;
    /** Test messages per channel per hour. */
    static final int MAX_TESTS_PER_HOUR = 5;

    public record Config(boolean emailAvailable, String publicUrl) {
    }

    public record ChannelDto(Long id, String kind, String name, String hint, boolean enabled, String createdBy,
                             String createdAt, String lastStatus, String lastDetail, String lastAt) {
        static ChannelDto from(AlertChannelEntity c) {
            return new ChannelDto(c.getId(), c.getKind(), c.getName(), c.getTargetHint(), c.isEnabled(),
                    c.getCreatedBy(), c.getCreatedAt().toString(), c.getLastStatus(), c.getLastDetail(),
                    c.getLastAt() == null ? null : c.getLastAt().toString());
        }
    }

    public record EnabledRequest(boolean enabled) {
    }

    public record HistoryRow(String at, String channel, String incidentId, String event, String status, String detail) {
    }

    private final AlertService alerts;
    private final AlertChannelRepository channels;
    private final AlertLogRepository log;
    private final String publicUrl;

    private final com.rootcause.server.catalog.ServiceRepository services;

    public AlertController(AlertService alerts, AlertChannelRepository channels, AlertLogRepository log,
                           com.rootcause.server.catalog.ServiceRepository services,
                           @Value("${app.public-url:http://localhost:5173}") String publicUrl) {
        this.services = services;
        this.alerts = alerts;
        this.channels = channels;
        this.log = log;
        this.publicUrl = publicUrl;
    }

    @GetMapping("/config")
    public Config config() {
        return new Config(alerts.emailAvailable(), publicUrl);
    }

    @GetMapping("/channels")
    public List<ChannelDto> list() {
        return channels.findAllByOrderByCreatedAtDesc().stream()
                .filter(c -> Tenancy.isCurrent(Tenancy.normalize(c.getCreatedBy())))
                .map(ChannelDto::from).toList();
    }

    @PostMapping("/channels")
    public ResponseEntity<?> create(@RequestBody ChannelRequest request) {
        try {
            AlertChannelEntity created = alerts.create(Tenancy.currentOwner(), request);
            return ResponseEntity.status(HttpStatus.CREATED).body(ChannelDto.from(created));
        } catch (IllegalArgumentException e) {
            return problem(HttpStatus.BAD_REQUEST, e.getMessage());
        }
    }

    @PutMapping("/channels/{id}")
    public ResponseEntity<?> setEnabled(@PathVariable Long id, @RequestBody EnabledRequest request) {
        Optional<AlertChannelEntity> found = owned(id);
        if (found.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        found.get().setEnabled(request.enabled());
        return ResponseEntity.ok(ChannelDto.from(channels.save(found.get())));
    }

    @DeleteMapping("/channels/{id}")
    public ResponseEntity<?> delete(@PathVariable Long id) {
        Optional<AlertChannelEntity> found = owned(id);
        if (found.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        channels.delete(found.get());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/channels/{id}/test")
    public ResponseEntity<?> test(@PathVariable Long id) {
        Optional<AlertChannelEntity> found = owned(id);
        if (found.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        AlertChannelEntity channel = found.get();
        // Test messages go to an address the user typed, so they're limited: otherwise this could be
        // used to spam someone through our email account (or flood a Discord/Telegram channel).
        long recent = log.countByChannelIdAndEventAndCreatedAtAfter(channel.getId(), AlertLogEntity.TEST,
                java.time.Instant.now().minus(java.time.Duration.ofHours(1)));
        if (recent >= MAX_TESTS_PER_HOUR) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS).body(new com.rootcause.server.web.ApiError(
                    "too_many_tests", "This channel already got " + MAX_TESTS_PER_HOUR
                    + " test messages in the last hour. Please try again later."));
        }
        SendResult result = alerts.send(channel, AlertMessages.testSubject(), AlertMessages.test());
        log.save(new AlertLogEntity(channel.getId(), channel.getName(), null, null, AlertLogEntity.TEST,
                result.ok() ? AlertLogEntity.SENT : AlertLogEntity.FAILED, result.message()));
        return ResponseEntity.ok(result);
    }

    @GetMapping("/history")
    public List<HistoryRow> history(@RequestParam(defaultValue = "50") int limit) {
        int n = Math.max(1, Math.min(limit, MAX_HISTORY));
        java.util.Set<Long> mine = new java.util.HashSet<>();
        for (AlertChannelEntity c : channels.findAll()) {
            if (Tenancy.isCurrent(Tenancy.normalize(c.getCreatedBy()))) {
                mine.add(c.getId());
            }
        }
        java.util.Set<String> myServices = services.ownedIds();
        if (mine.isEmpty() && myServices.isEmpty()) {
            return List.of();
        }
        // An empty IN list is not valid in every database, so pass a placeholder that matches nothing.
        return log.historyFor(mine.isEmpty() ? List.of(-1L) : mine,
                        myServices.isEmpty() ? List.of("") : myServices, PageRequest.of(0, n)).stream()
                .map(l -> new HistoryRow(l.getCreatedAt().toString(), l.getChannelName(), l.getIncidentId(),
                        l.getEvent(), l.getStatus(), l.getDetail()))
                .toList();
    }

    /** A channel, only if the signed-in account added it (otherwise it looks like it doesn't exist). */
    private Optional<AlertChannelEntity> owned(Long id) {
        return channels.findById(id).filter(c -> Tenancy.isCurrent(Tenancy.normalize(c.getCreatedBy())));
    }

    private static ResponseEntity<ApiError> problem(HttpStatus status, String message) {
        return ResponseEntity.status(status).body(new ApiError("alert_error", message));
    }
}
