package com.rootcause.server.catalog;

import com.rootcause.server.incidents.IncidentService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** A connected app is only "down" for silence this server was awake to notice. */
class SilentAppTest {

    private static final Duration MAX_SILENCE = Duration.ofSeconds(90);

    private ServiceRepository services;
    private CheckResultRepository checks;
    private IncidentService incidents;
    private MonitorService monitor;
    private ServiceEntity app;

    @BeforeEach
    void setUp() {
        services = mock(ServiceRepository.class);
        checks = mock(CheckResultRepository.class);
        incidents = mock(IncidentService.class);
        monitor = new MonitorService(services, checks, incidents);
        app = ServiceFactory.newBlank(services, "My app");
        app.setId("my-app");
        app.setHealthCheckUrl(null);
        app.setStatus("healthy");
        when(services.findById("my-app")).thenReturn(Optional.of(app));
        when(checks.findByServiceIdOrderByCheckedAtDesc(anyString(), any()))
                .thenReturn(List.of(new CheckResultEntity("my-app", Instant.now(), false, 0)));
    }

    private void check(long lastReportSecondsAgo, long watchingForSeconds) {
        Instant now = Instant.now();
        app.setLastCheckedAt(now.minusSeconds(lastReportSecondsAgo).toString());
        monitor.markStaleIfSilent("my-app", MAX_SILENCE, now.minusSeconds(watchingForSeconds));
    }

    @Test
    void timeTheServerWasOffIsNotCountedAsSilence() {
        check(40 * 24 * 3600, 20);

        assertEquals("healthy", app.getStatus());
        verify(checks, never()).save(any());
        verify(incidents, never()).onCheck(any(), any(), any(), org.mockito.ArgumentMatchers.anyBoolean(), any());
    }

    @Test
    void anAppThatStaysSilentAfterTheServerIsBackIsMarkedDown() {
        check(40 * 24 * 3600, 120);

        assertEquals("critical", app.getStatus());
        verify(incidents).onCheck(eq("my-app"), any(), any(), eq(true), any());
    }

    @Test
    void anAppThatGoesSilentWhileWeWatchIsMarkedDown() {
        check(100, 3600);

        assertEquals("critical", app.getStatus());
    }
}
