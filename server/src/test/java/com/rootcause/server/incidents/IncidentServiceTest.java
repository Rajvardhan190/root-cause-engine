package com.rootcause.server.incidents;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Checks the open / resolve rules of the automatic incident engine. */
class IncidentServiceTest {

    private IncidentRepository repository;
    private IncidentService service;

    @BeforeEach
    void setUp() {
        repository = mock(IncidentRepository.class);
        service = new IncidentService(repository);
        when(repository.minDisplayOrder()).thenReturn(0);
        when(repository.findAllIds()).thenReturn(List.of("INC-4471", "INC-4480", "not-a-number"));
        when(repository.findFirstByServiceIdAndSourceAndResolvedAtIsNull("web", IncidentService.AUTO))
                .thenReturn(Optional.empty());
    }

    private IncidentEntity openIncident() {
        IncidentEntity i = IncidentEntity.blank();
        i.setId("INC-4501");
        i.setSeverity("critical");
        i.setTitle("Web is down");
        i.setServiceId("web");
        i.setServiceName("Web");
        i.setStartedAt("2026-10-17 10:00");
        i.setStartedAtIso(Instant.now().minusSeconds(300).toString());
        i.setWorkflowStatus("Investigating");
        i.setImpact("High");
        i.setDescription("Requests are failing.");
        i.setSource(IncidentService.AUTO);
        return i;
    }

    private void whenOpenExists(IncidentEntity incident) {
        when(repository.findFirstByServiceIdAndSourceAndResolvedAtIsNull("web", IncidentService.AUTO))
                .thenReturn(Optional.of(incident));
    }

    @Test
    void theLengthIsOnlyAnUpperLimitWhenTheServerWasOffDuringTheIncident() {
        service = new IncidentService(repository, () -> Instant.now().minusSeconds(20));
        IncidentEntity incident = openIncident(); // started 300 seconds ago
        whenOpenExists(incident);
        service.onCheck("web", "Web", "down", false, List.of(true, true));

        assertEquals("Resolved", incident.getWorkflowStatus());
        assertTrue(incident.getDescription().contains("Recovered after at most 5 minutes."), incident.getDescription());
        assertTrue(incident.getDescription().contains("off or asleep"), incident.getDescription());
    }

    @Test
    void theLengthIsExactWhenTheServerWatchedTheWholeIncident() {
        service = new IncidentService(repository, () -> Instant.now().minusSeconds(3600));
        IncidentEntity incident = openIncident();
        whenOpenExists(incident);
        service.onCheck("web", "Web", "down", false, List.of(true, true));

        assertTrue(incident.getDescription().endsWith("Recovered after 5 minutes."), incident.getDescription());
    }

    @Test
    void oneFailedCheckOfAMonitoredServiceDoesNotOpenAnIncident() {
        service.onCheck("web", "Web", "down", false, List.of(false));
        verify(repository, never()).save(any());
    }

    @Test
    void twoFailedChecksInARowOpenOneIncident() {
        service.onCheck("web", "Web", "Requests are failing.", false, List.of(false, false));

        ArgumentCaptor<IncidentEntity> saved = ArgumentCaptor.forClass(IncidentEntity.class);
        verify(repository).save(saved.capture());
        IncidentEntity i = saved.getValue();
        assertEquals("INC-4501", i.getId()); // numbering starts above the sample incidents
        assertEquals("auto", i.getSource());
        assertEquals("critical", i.getSeverity());
        assertEquals("Web is down", i.getTitle());
        assertEquals("Investigating", i.getWorkflowStatus());
        assertEquals("High", i.getImpact());
        assertEquals(-1, i.getDisplayOrder());
        assertEquals("web", i.getServiceId());
        assertTrue(i.getResolvedAt() == null);
    }

    @Test
    void firstNumberStartsAboveTheSampleIncidents() {
        when(repository.findAllIds()).thenReturn(List.of("INC-4471"));
        service.onCheck("web", "Web", "down", false, List.of(false, false));

        ArgumentCaptor<IncidentEntity> saved = ArgumentCaptor.forClass(IncidentEntity.class);
        verify(repository).save(saved.capture());
        assertEquals("INC-4501", saved.getValue().getId());
    }

    @Test
    void numberingContinuesAboveTheHighestExistingId() {
        when(repository.findAllIds()).thenReturn(List.of("INC-4471", "INC-4520"));
        service.onCheck("web", "Web", "down", false, List.of(false, false));

        ArgumentCaptor<IncidentEntity> saved = ArgumentCaptor.forClass(IncidentEntity.class);
        verify(repository).save(saved.capture());
        assertEquals("INC-4521", saved.getValue().getId());
    }

    @Test
    void doesNotOpenASecondIncidentWhileOneIsOpen() {
        whenOpenExists(openIncident());
        service.onCheck("web", "Web", "down", false, List.of(false, false));
        verify(repository, never()).save(any());
    }

    @Test
    void twoGoodChecksResolveTheOpenIncident() {
        IncidentEntity open = openIncident();
        whenOpenExists(open);

        service.onCheck("web", "Web", "down", false, List.of(true, true));

        verify(repository).save(open);
        assertEquals("Resolved", open.getWorkflowStatus());
        assertNotNull(open.getResolvedAt());
        assertTrue(open.getDescription().contains("Recovered after"), open.getDescription());
    }

    @Test
    void oneGoodCheckAfterAFailureDoesNotResolveYet() {
        IncidentEntity open = openIncident();
        whenOpenExists(open);

        service.onCheck("web", "Web", "down", false, List.of(true, false));

        verify(repository, never()).save(any());
        assertEquals("Investigating", open.getWorkflowStatus());
    }

    @Test
    void goodChecksWithNothingOpenDoNothing() {
        service.onCheck("web", "Web", "down", false, List.of(true, true));
        verify(repository, never()).save(any());
    }

    @Test
    void aConnectedAppOpensOnTheFirstReportedFailure() {
        service.onCheck("web", "Web", "stopped reporting", true, List.of(false));
        verify(repository).save(any(IncidentEntity.class));
    }

    @Test
    void aConnectedAppResolvesOnTheFirstGoodReport() {
        IncidentEntity open = openIncident();
        whenOpenExists(open);

        service.onCheck("web", "Web", "stopped reporting", true, List.of(true));

        assertEquals("Resolved", open.getWorkflowStatus());
    }

    @Test
    void resolveOpenForClosesWithTheGivenReason() {
        IncidentEntity open = openIncident();
        whenOpenExists(open);

        service.resolveOpenFor("web", "The monitor was removed.");

        assertEquals("Resolved", open.getWorkflowStatus());
        assertTrue(open.getDescription().endsWith("The monitor was removed."));
    }

    @Test
    void resolveOpenForDoesNothingWhenNothingIsOpen() {
        service.resolveOpenFor("web", "The monitor was removed.");
        verify(repository, never()).save(any());
    }

    @Test
    void aThousandIncidentsOpenedAtTheSameMomentAllGetTheirOwnNumber() throws Exception {
        // The database can't see incidents that are still being saved, so it keeps reporting the same ids.
        java.util.Queue<String> saved = new java.util.concurrent.ConcurrentLinkedQueue<>();
        when(repository.save(any())).thenAnswer(inv -> {
            saved.add(((IncidentEntity) inv.getArgument(0)).getId());
            return inv.getArgument(0);
        });
        var pool = java.util.concurrent.Executors.newFixedThreadPool(16);
        var start = new java.util.concurrent.CountDownLatch(1);
        List<java.util.concurrent.Future<?>> jobs = new java.util.ArrayList<>();
        for (int i = 0; i < 1000; i++) {
            String id = "svc-" + i;
            jobs.add(pool.submit(() -> {
                start.await();
                service.onCheck(id, id, "down", true, List.of(false));
                return null;
            }));
        }
        start.countDown();
        for (var job : jobs) {
            job.get();
        }
        pool.shutdown();
        assertEquals(1000, saved.size());
        assertEquals(1000, new java.util.HashSet<>(saved).size(), "every incident has its own number");
    }
}
