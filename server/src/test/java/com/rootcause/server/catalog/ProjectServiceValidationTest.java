package com.rootcause.server.catalog;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.rootcause.server.incidents.IncidentRepository;
import com.rootcause.server.incidents.IncidentService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.PlatformTransactionManager;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

/**
 * Bad input must be rejected with a clear message, before anything is
 * checked on the network or saved to the database.
 */
class ProjectServiceValidationTest {

    private ServiceRepository services;
    private ServiceLinkRepository links;
    private ProjectService projects;

    @BeforeEach
    void setUp() {
        services = mock(ServiceRepository.class);
        links = mock(ServiceLinkRepository.class);
        // A real MonitorService built from fake repositories (Mockito can't fake the class itself here).
        MonitorService monitor = new MonitorService(
                services, mock(CheckResultRepository.class), new IncidentService(mock(IncidentRepository.class)));
        projects = new ProjectService(services, links, monitor, new ObjectMapper(),
                mock(PlatformTransactionManager.class));
    }

    private String messageFor(ProjectRequest request) {
        ProjectService.InvalidProjectException ex =
                assertThrows(ProjectService.InvalidProjectException.class, () -> projects.create(request));
        verifyNoInteractions(services, links);
        return ex.getMessage();
    }

    @Test
    void rejectsAnUnknownKind() {
        assertEquals("Choose website or app.",
                messageFor(new ProjectRequest("blog", "Shop", "shop.com", null, null, null, null, null)));
    }

    @Test
    void rejectsABlankName() {
        assertEquals("Give the project a name.",
                messageFor(new ProjectRequest("website", "   ", "shop.com", null, null, null, null, null)));
    }

    @Test
    void rejectsATooLongName() {
        String longName = "x".repeat(61);
        assertTrue(messageFor(new ProjectRequest("website", longName, "shop.com", null, null, null, null, null))
                .contains("too long"));
    }

    @Test
    void aWebsiteNeedsAtLeastOnePart() {
        assertTrue(messageFor(new ProjectRequest("website", "Shop", "", null, "  ", null, null, null))
                .contains("at least one part"));
    }

    @Test
    void aDatabaseNeedsBothHostAndPort() {
        assertEquals("Database: enter both the host and the port.",
                messageFor(new ProjectRequest("website", "Shop", "shop.com", null, null, "db.shop.com", "", "PostgreSQL")));
        assertEquals("Database: enter both the host and the port.",
                messageFor(new ProjectRequest("app", "Shop", null, null, null, "", "5432", null)));
    }

    @Test
    void aBadServerAddressNamesTheField() {
        assertTrue(messageFor(new ProjectRequest("website", "Shop", "shop.com", null, "not valid", null, null, null))
                .startsWith("Server:"));
    }

    @Test
    void aServerWithoutAPortIsRejected() {
        assertTrue(messageFor(new ProjectRequest("website", "Shop", null, null, "45.12.9.3", null, null, null))
                .startsWith("Server:"));
    }

    @Test
    void aBadDatabasePortIsRejected() {
        assertTrue(messageFor(new ProjectRequest("website", "Shop", null, null, null, "db.shop.com", "99999", "MySQL"))
                .startsWith("MySQL:"));
    }
}
