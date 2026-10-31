package com.rootcause.server.diagnosis;

import com.rootcause.server.catalog.CheckResultEntity;
import com.rootcause.server.catalog.CheckResultRepository;
import com.rootcause.server.catalog.ServiceEntity;
import com.rootcause.server.catalog.ServiceLinkEntity;
import com.rootcause.server.catalog.ServiceLinkRepository;
import com.rootcause.server.catalog.ServiceRepository;
import com.rootcause.server.diagnosis.DiagnosisEngine.IncidentRef;
import com.rootcause.server.diagnosis.DiagnosisEngine.Link;
import com.rootcause.server.diagnosis.DiagnosisEngine.Node;
import com.rootcause.server.diagnosis.Outages.CheckPoint;
import com.rootcause.server.diagnosis.Outages.Outage;
import com.rootcause.server.incidents.IncidentEntity;
import com.rootcause.server.incidents.IncidentRepository;
import com.rootcause.server.incidents.IncidentService;
import com.rootcause.server.logs.MachineSampleEntity;
import com.rootcause.server.logs.MachineSampleRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/**
 * Gathers the real data the {@link DiagnosisEngine} needs (the connected parts,
 * the dependency links and each part's check history) and runs it. Everything
 * is computed on demand from the stored history, so the answer is always based
 * on the latest data and works for resolved incidents too.
 */
@Service
public class DiagnosisService {

    /** How far before an incident to read history (for the "was it getting slower?" check). */
    private static final Duration HISTORY_BEFORE = Duration.ofMinutes(40);
    private static final int MAX_CHECKS_PER_SERVICE = 5000;
    private static final int MAX_PARTS = 40;

    private final ServiceRepository services;
    private final ServiceLinkRepository links;
    private final CheckResultRepository checks;
    private final IncidentRepository incidents;

    private final MachineSampleRepository samples;

    public DiagnosisService(ServiceRepository services, ServiceLinkRepository links,
                            CheckResultRepository checks, IncidentRepository incidents,
                            MachineSampleRepository samples) {
        this.samples = samples;
        this.services = services;
        this.links = links;
        this.checks = checks;
        this.incidents = incidents;
    }

    /** The analysis of one incident, or empty if there is no such incident. */
    @Transactional(readOnly = true)
    public Optional<Diagnosis> forIncident(String incidentId) {
        Optional<IncidentEntity> found = incidents.findById(incidentId);
        if (found.isEmpty()) {
            return Optional.empty();
        }
        IncidentEntity incident = found.get();
        if (!IncidentService.AUTO.equals(incident.getSource())) {
            return Optional.of(Diagnosis.sample(Instant.now().toString()));
        }
        try {
            Instant start = Instant.parse(incident.getStartedAtIso());
            Instant end = incident.getResolvedAt() == null ? null : Instant.parse(incident.getResolvedAt());
            return Optional.of(analyse(incident.getId(), incident.getServiceId(), start, end));
        } catch (Exception e) {
            return Optional.of(Diagnosis.unclear(
                    "This incident's times couldn't be read, so it can't be analysed.", Instant.now().toString()));
        }
    }

    /**
     * What is wrong with one service right now: the analysis of its open
     * incident, or of its current outage if no incident has opened yet. Empty
     * if the service doesn't exist; a "healthy" answer if nothing is wrong.
     */
    @Transactional(readOnly = true)
    public Optional<Diagnosis> forService(String serviceId) {
        Optional<ServiceEntity> found = services.findById(serviceId);
        if (found.isEmpty()) {
            return Optional.empty();
        }
        ServiceEntity service = found.get();

        Optional<IncidentEntity> open = incidents.findFirstByServiceIdAndSourceAndResolvedAtIsNull(
                serviceId, IncidentService.AUTO);
        if (open.isPresent()) {
            return forIncident(open.get().getId());
        }

        boolean connected = service.isMonitored() || service.isPushEnabled();
        if (connected && "critical".equals(service.getStatus())) {
            Instant now = Instant.now();
            List<CheckPoint> history = historyOf(serviceId, now.minus(HISTORY_BEFORE));
            List<Outage> outages = Outages.find(history, service.isMonitored() ? 2 : 1);
            Instant start = outages.stream().filter(Outage::ongoing).map(Outage::start).findFirst()
                    .orElse(now.minus(5, ChronoUnit.MINUTES));
            return Optional.of(analyse(null, serviceId, start, null));
        }
        return Optional.of(Diagnosis.healthy(Instant.now().toString()));
    }

    // ------------------------------------------------------------------

    private Diagnosis analyse(String incidentId, String serviceId, Instant start, Instant end) {
        Instant now = Instant.now();
        Instant since = start.minus(HISTORY_BEFORE);
        Instant oldest = now.minus(30, ChronoUnit.DAYS);
        if (since.isBefore(oldest)) {
            since = oldest;
        }

        Set<String> ids = componentOf(serviceId);
        List<Node> nodes = new ArrayList<>();
        for (ServiceEntity s : services.findAllById(ids)) {
            boolean connected = s.isMonitored() || s.isPushEnabled();
            Instant from = start.minus(Duration.ofMinutes(10));
            Instant to = (end != null ? end : now).plus(Duration.ofMinutes(2));
            Double peakCpu = null;
            Double peakMem = null;
            if (s.isPushEnabled()) {
                for (MachineSampleEntity m : samples.findByServiceIdAndSampledAtAfterOrderBySampledAtAsc(s.getId(), from)) {
                    if (m.getSampledAt().isAfter(to)) {
                        continue;
                    }
                    if (m.getCpu() != null && (peakCpu == null || m.getCpu() > peakCpu)) {
                        peakCpu = m.getCpu();
                    }
                    if (m.getMemory() != null && (peakMem == null || m.getMemory() > peakMem)) {
                        peakMem = m.getMemory();
                    }
                }
            }
            nodes.add(new Node(s.getId(), s.getName(), s.getRole(), connected, !s.isMonitored(), s.isPaused(),
                    s.getErrorRatePct(), connected ? historyOf(s.getId(), since) : List.of(), peakCpu, peakMem));
        }

        List<Link> linkList = new ArrayList<>();
        for (ServiceLinkEntity l : links.findAll()) {
            if (ids.contains(l.getFromServiceId()) && ids.contains(l.getToServiceId())) {
                linkList.add(new Link(l.getFromServiceId(), l.getToServiceId()));
            }
        }

        return DiagnosisEngine.diagnose(new IncidentRef(incidentId, serviceId, start, end), nodes, linkList, now,
                ZoneId.systemDefault());
    }

    private List<CheckPoint> historyOf(String serviceId, Instant since) {
        List<CheckPoint> points = new ArrayList<>();
        for (CheckResultEntity c : checks.findByServiceIdAndCheckedAtAfterOrderByCheckedAtAsc(
                serviceId, since, PageRequest.of(0, MAX_CHECKS_PER_SERVICE))) {
            points.add(new CheckPoint(c.getCheckedAt(), c.isUp(), c.getLatencyMs()));
        }
        return points;
    }

    /** Every service joined to this one by links, in either direction (capped). */
    private Set<String> componentOf(String serviceId) {
        List<ServiceLinkEntity> all = links.findAll();
        Set<String> seen = new LinkedHashSet<>();
        Deque<String> queue = new ArrayDeque<>();
        queue.add(serviceId);
        while (!queue.isEmpty() && seen.size() < MAX_PARTS) {
            String id = queue.poll();
            if (!seen.add(id)) {
                continue;
            }
            Set<String> next = new HashSet<>();
            for (ServiceLinkEntity l : all) {
                if (l.getFromServiceId().equals(id)) {
                    next.add(l.getToServiceId());
                } else if (l.getToServiceId().equals(id)) {
                    next.add(l.getFromServiceId());
                }
            }
            queue.addAll(next);
        }
        return seen;
    }
}
