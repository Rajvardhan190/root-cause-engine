package com.rootcause.server.catalog;

import com.rootcause.server.incidents.IncidentService;
import com.rootcause.server.live.LiveEvents;
import com.rootcause.server.pricing.PlanService;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** The sample shop reports from inside this server, so its silence is never an outage of the shop. */
class SampleShopSilenceTest {

    private final ServiceRepository services = mock(ServiceRepository.class);
    private final MonitorService monitor = mock(MonitorService.class);

    private ServiceEntity app(String id, boolean sample) {
        ServiceEntity e = ServiceFactory.newBlank(services, id);
        e.setId(id);
        e.setHealthCheckUrl(null);
        e.setSample(sample);
        return e;
    }

    @Test
    void onlyRealAppsAreMarkedDownForSilence() {
        List<ServiceEntity> connected = List.of(app("shop", true), app("real", false));
        when(services.findByIngestKeyHashIsNotNull()).thenReturn(connected);
        new MonitorScheduler(services, mock(CheckResultRepository.class), monitor, mock(LiveEvents.class),
                mock(PlanService.class), mock(IncidentService.class), WatchTime.startedAt(Instant.now()))
                .detectSilentApps();

        verify(monitor).markStaleIfSilent(eq("real"), any(), any());
        verify(monitor, never()).markStaleIfSilent(eq("shop"), any(), any());
    }
}
