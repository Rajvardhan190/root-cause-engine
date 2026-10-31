package com.rootcause.server.alerts;

import com.rootcause.server.alerts.AlertMessages.IncidentInfo;
import com.rootcause.server.alerts.AlertPlanner.Candidate;
import com.rootcause.server.alerts.AlertPlanner.Group;
import com.rootcause.server.alerts.AlertService.SendResult;
import com.rootcause.server.catalog.ServiceEntity;
import com.rootcause.server.catalog.ServiceRepository;
import com.rootcause.server.diagnosis.Diagnosis;
import com.rootcause.server.diagnosis.DiagnosisService;
import com.rootcause.server.incidents.IncidentEntity;
import com.rootcause.server.incidents.IncidentRepository;
import com.rootcause.server.incidents.IncidentService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Sends the alerts. Every few seconds it looks at the incidents and decides:
 *
 *  - OPENED: an automatic incident that is at least 20 seconds old (so the
 *    chain has settled and the cause can be named) and has not been dealt with
 *    yet. Incidents that name the same cause become ONE alert (the others are
 *    marked covered). A part that already alerted a channel in the last 5
 *    minutes is skipped (flapping protection).
 *  - RESOLVED: an incident that was alerted about and has recovered gets one
 *    "recovered" message to the same channels.
 *
 * All decisions are recorded in the alert log, so a restart never causes a
 * repeat, and only recent incidents (last 15 minutes) are considered, so
 * adding a channel doesn't dump old news.
 */
@Component
public class AlertDispatcher {

    private static final Logger LOG = LoggerFactory.getLogger(AlertDispatcher.class);

    private static final Duration SETTLE = Duration.ofSeconds(20);
    private static final Duration FRESH = Duration.ofMinutes(15);
    private static final Duration FLAPPING = Duration.ofMinutes(5);

    private final AlertChannelRepository channels;
    private final AlertLogRepository log;
    private final IncidentRepository incidents;
    private final DiagnosisService diagnosis;
    private final AlertService alerts;
    private final ServiceRepository services;
    private final String publicUrl;

    public AlertDispatcher(AlertChannelRepository channels, AlertLogRepository log, IncidentRepository incidents,
                           DiagnosisService diagnosis, AlertService alerts, ServiceRepository services,
                           @Value("${app.public-url:http://localhost:5173}") String publicUrl) {
        this.services = services;
        this.channels = channels;
        this.log = log;
        this.incidents = incidents;
        this.diagnosis = diagnosis;
        this.alerts = alerts;
        this.publicUrl = publicUrl.endsWith("/") ? publicUrl.substring(0, publicUrl.length() - 1) : publicUrl;
    }

    @Scheduled(initialDelay = 30_000, fixedDelay = 10_000)
    public void tick() {
        try {
            runOnce(Instant.now());
        } catch (Exception e) {
            // One bad cycle must never stop the timer.
            LOG.warn("Alert cycle failed: {}", e.toString());
        }
    }

    /** One pass of the dispatcher at time {@code now}. Public so it can be run directly in tests. */
    public void runOnce(Instant now) {
        List<AlertChannelEntity> enabled = channels.findByEnabledTrue();
        if (enabled.isEmpty()) {
            return;
        }
        sendOpened(now, enabled);
        sendResolved(now, enabled);
    }

    // ------------------------------------------------------------------

    private void sendOpened(Instant now, List<AlertChannelEntity> enabled) {
        List<IncidentEntity> waiting = new ArrayList<>();
        for (IncidentEntity i : incidents.findBySourceAndResolvedAtIsNull(IncidentService.AUTO)) {
            Instant start = parse(i.getStartedAtIso());
            if (start != null && !start.isAfter(now.minus(SETTLE)) && !start.isBefore(now.minus(FRESH))
                    && !log.existsByIncidentIdAndEvent(i.getId(), AlertLogEntity.OPENED)) {
                waiting.add(i);
            }
        }
        if (waiting.isEmpty()) {
            return;
        }

        Map<String, IncidentEntity> byId = new HashMap<>();
        Map<String, Diagnosis> analysis = new HashMap<>();
        List<Candidate> candidates = new ArrayList<>();
        for (IncidentEntity i : waiting) {
            byId.put(i.getId(), i);
            Diagnosis d = diagnosis.forIncident(i.getId()).orElse(null);
            analysis.put(i.getId(), d);
            String causeId = d != null && ("found".equals(d.state()) || "limited".equals(d.state()))
                    && !d.causes().isEmpty() ? d.causes().get(0).serviceId() : null;
            candidates.add(new Candidate(i.getId(), i.getServiceId(), parse(i.getStartedAtIso()), causeId));
        }

        for (Group group : AlertPlanner.group(candidates)) {
            IncidentEntity primary = byId.get(group.primary().incidentId());
            IncidentInfo info = info(primary);
            String text = AlertMessages.opened(info, analysis.get(primary.getId()), link(primary));
            String subject = AlertMessages.openedSubject(info);

            String owner = ownerOf(primary.getServiceId());
            for (AlertChannelEntity channel : enabled) {
                // An account's alerts go only to that account's own channels.
                if (!belongsTo(channel, owner)) {
                    continue;
                }
                if (log.sentRecently(channel.getId(), primary.getServiceId(), now.minus(FLAPPING))) {
                    log.save(new AlertLogEntity(channel.getId(), channel.getName(), primary.getId(),
                            primary.getServiceId(), AlertLogEntity.OPENED, AlertLogEntity.THROTTLED,
                            "This part already alerted this channel in the last 5 minutes."));
                    continue;
                }
                SendResult result = alerts.send(channel, subject, text);
                log.save(new AlertLogEntity(channel.getId(), channel.getName(), primary.getId(),
                        primary.getServiceId(), AlertLogEntity.OPENED,
                        result.ok() ? AlertLogEntity.SENT : AlertLogEntity.FAILED, result.message()));
            }

            for (Candidate covered : group.covered()) {
                IncidentEntity other = byId.get(covered.incidentId());
                log.save(new AlertLogEntity(null, null, other.getId(), other.getServiceId(), AlertLogEntity.OPENED,
                        AlertLogEntity.COVERED, "Covered by the alert for " + primary.getId() + "."));
            }
        }
    }

    private void sendResolved(Instant now, List<AlertChannelEntity> enabled) {
        Map<Long, AlertChannelEntity> byId = new HashMap<>();
        for (AlertChannelEntity c : enabled) {
            byId.put(c.getId(), c);
        }

        for (IncidentEntity i : incidents.findBySourceAndResolvedAtIsNotNullOrderByStartedAtIsoDesc(
                IncidentService.AUTO, PageRequest.of(0, 50))) {
            Instant resolvedAt = parse(i.getResolvedAt());
            Instant start = parse(i.getStartedAtIso());
            // Only real recoveries get a "recovered" message, not removed or reset monitors.
            if (resolvedAt == null || start == null || resolvedAt.isBefore(now.minus(FRESH))
                    || i.getDescription() == null || !i.getDescription().contains("Recovered after")) {
                continue;
            }

            for (AlertLogEntity sent : log.findByIncidentIdAndEventAndStatus(
                    i.getId(), AlertLogEntity.OPENED, AlertLogEntity.SENT)) {
                AlertChannelEntity channel = byId.get(sent.getChannelId());
                if (channel == null || !belongsTo(channel, ownerOf(i.getServiceId()))
                        || log.existsByChannelIdAndIncidentIdAndEvent(channel.getId(), i.getId(), AlertLogEntity.RESOLVED)) {
                    continue;
                }
                IncidentInfo info = info(i);
                SendResult result = alerts.send(channel, AlertMessages.resolvedSubject(info),
                        AlertMessages.resolved(info, Duration.between(start, resolvedAt).getSeconds(), link(i)));
                log.save(new AlertLogEntity(channel.getId(), channel.getName(), i.getId(), i.getServiceId(),
                        AlertLogEntity.RESOLVED, result.ok() ? AlertLogEntity.SENT : AlertLogEntity.FAILED,
                        result.message()));
            }
        }
    }

    // ------------------------------------------------------------------

    private String ownerOf(String serviceId) {
        return services.findById(serviceId).map(ServiceEntity::getOwner).orElse(null);
    }

    static boolean belongsTo(AlertChannelEntity channel, String owner) {
        return owner != null && owner.equalsIgnoreCase(channel.getCreatedBy());
    }

    private static IncidentInfo info(IncidentEntity i) {
        return new IncidentInfo(i.getId(), i.getTitle(), i.getServiceName(), i.getStartedAt());
    }

    private String link(IncidentEntity i) {
        return publicUrl + "/incidents/" + i.getId();
    }

    private static Instant parse(String iso) {
        try {
            return iso == null ? null : Instant.parse(iso);
        } catch (Exception e) {
            return null;
        }
    }
}
