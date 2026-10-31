package com.rootcause.server.cleanup;

import com.rootcause.server.catalog.CheckResultRepository;
import com.rootcause.server.catalog.ServiceLinkRepository;
import com.rootcause.server.incidents.IncidentEntity;
import com.rootcause.server.incidents.IncidentNoteRepository;
import com.rootcause.server.incidents.IncidentRepository;
import com.rootcause.server.logs.AppLogRepository;
import com.rootcause.server.logs.MachineSampleRepository;
import com.rootcause.server.signals.SignalRepository;
import com.rootcause.server.traces.TraceRepository;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Everything stored about one service, removed together when the service is
 * deleted, so nothing is left behind that no one can see or clean up.
 */
@Component
public class ServiceDataCleaner {

    private final CheckResultRepository checks;
    private final AppLogRepository logs;
    private final ServiceLinkRepository links;
    private final IncidentRepository incidents;
    private final IncidentNoteRepository notes;
    private final SignalRepository signals;
    private final TraceRepository traces;
    private final MachineSampleRepository samples;

    public ServiceDataCleaner(CheckResultRepository checks, AppLogRepository logs, ServiceLinkRepository links,
                              IncidentRepository incidents, IncidentNoteRepository notes, SignalRepository signals,
                              TraceRepository traces, MachineSampleRepository samples) {
        this.checks = checks;
        this.logs = logs;
        this.links = links;
        this.incidents = incidents;
        this.notes = notes;
        this.signals = signals;
        this.traces = traces;
        this.samples = samples;
    }

    @Transactional
    public void deleteAllFor(String serviceId) {
        checks.deleteForService(serviceId);
        logs.deleteForService(serviceId);
        links.deleteAllTouching(serviceId);
        for (IncidentEntity i : incidents.findByServiceIdOrderByDisplayOrder(serviceId)) {
            notes.deleteAll(notes.findByIncidentIdOrderByIdAsc(i.getId()));
            incidents.delete(i);
        }
        signals.deleteAll(signals.findBySourceOrderByDisplayOrder(serviceId));
        traces.deleteForService(serviceId);
        samples.deleteForService(serviceId);
    }
}
