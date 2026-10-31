package com.rootcause.server.diagnosis;

import com.rootcause.server.catalog.CheckResultEntity;
import com.rootcause.server.catalog.CheckResultRepository;
import com.rootcause.server.catalog.ServiceEntity;
import com.rootcause.server.catalog.ServiceFactory;
import com.rootcause.server.catalog.ServiceLinkEntity;
import com.rootcause.server.catalog.ServiceLinkRepository;
import com.rootcause.server.catalog.ServiceRepository;
import com.rootcause.server.incidents.IncidentEntity;
import com.rootcause.server.incidents.IncidentRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assumptions.assumeTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * End-to-end check of the cause finder against the real application and the
 * local PostgreSQL: a website, backend and database are created, their check
 * history is written so that the database fails first, and the API must name
 * the database. Runs in a rolled-back transaction, so nothing is left behind.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class DiagnosisApiIntegrationTest {

    @Autowired
    private MockMvc mvc;
    @Autowired
    private ServiceRepository services;
    @Autowired
    private ServiceLinkRepository links;
    @Autowired
    private CheckResultRepository checks;
    @Autowired
    private IncidentRepository incidents;
    @Autowired
    private com.fasterxml.jackson.databind.ObjectMapper mapper;

    private Instant base;

    @BeforeEach
    void setUp() {
        base = Instant.now().minus(30, ChronoUnit.MINUTES);

        // Website -> Backend -> Database. The database fails first, then the backend, then the website.
        part("ZZ Diag Website", "frontend", 40, 20);
        part("ZZ Diag Backend", "backend", 30, 30);
        part("ZZ Diag Database", "database", 20, 40);
        links.save(new ServiceLinkEntity("zz-diag-website", "zz-diag-backend"));
        links.save(new ServiceLinkEntity("zz-diag-backend", "zz-diag-database"));

        // A fourth, perfectly healthy service that is not connected to the others.
        part("ZZ Diag Other", "server", 60, 0);

        IncidentEntity incident = IncidentEntity.blank();
        incident.setId("INC-9998");
        incident.setSeverity("critical");
        incident.setTitle("ZZ Diag Website is down");
        incident.setServiceId("zz-diag-website");
        incident.setServiceName("ZZ Diag Website");
        incident.setStartedAt("2026-10-17 10:00");
        incident.setStartedAtIso(base.plus(40 * 15 + 30, ChronoUnit.SECONDS).toString());
        incident.setWorkflowStatus("Investigating");
        incident.setImpact("High");
        incident.setDescription("Requests are failing.");
        incident.setDisplayOrder(-200);
        incident.setSource("auto");
        incidents.save(incident);
    }

    /** A pull-monitored service with {@code up} good checks followed by {@code down} failed ones, 15 s apart. */
    private void part(String name, String role, int up, int down) {
        ServiceEntity s = ServiceFactory.newBlank(services, name);
        s.setDescription("Test part");
        s.setProject("ZZ Diag");
        s.setRole(role);
        s.setHealthCheckUrl("https://example.invalid");
        s.setStatus(down > 0 ? "critical" : "healthy");
        s.setOwner("tester"); // the account the requests below are made as
        services.save(s);
        for (int i = 0; i < up + down; i++) {
            checks.save(new CheckResultEntity(s.getId(), base.plusSeconds(15L * i), i < up, i < up ? 40 : 0));
        }
    }

    @Test
    void theDatabaseIsNamedAsTheCauseOfAnIncident() throws Exception {
        mvc.perform(get("/api/incidents/INC-9998/diagnosis").with(user("tester")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.state").value("found"))
                .andExpect(jsonPath("$.headline").value("Likely cause: ZZ Diag Database"))
                .andExpect(jsonPath("$.causes.length()").value(1))
                .andExpect(jsonPath("$.causes[0].serviceId").value("zz-diag-database"))
                .andExpect(jsonPath("$.causes[0].kind").value("DATABASE_DOWN"))
                .andExpect(jsonPath("$.causes[0].confidence").value("high"))
                .andExpect(jsonPath("$.affected.length()").value(2))
                .andExpect(jsonPath("$.timeline.length()").value(3))
                .andExpect(jsonPath("$.suggestionNote").value(org.hamcrest.Matchers.startsWith("Possible fix (not guaranteed)")))
                .andExpect(jsonPath("$.causes[0].suggestions[?(@.type == 'quick')]").isNotEmpty())
                .andExpect(jsonPath("$.causes[0].suggestions[?(@.type == 'proper')]").isNotEmpty());
    }

    @Test
    void asksAboutAServiceUseTheSameAnalysisAsItsOpenIncident() throws Exception {
        // The website has an open incident, so asking about the website gives that analysis.
        mvc.perform(get("/api/services/zz-diag-website/diagnosis").with(user("tester")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.causes[0].serviceId").value("zz-diag-database"));
    }

    @Test
    void aFailingServiceWithoutAnIncidentYetIsStillAnalysed() throws Exception {
        // The backend has no incident record, but it is failing right now.
        mvc.perform(get("/api/services/zz-diag-backend/diagnosis").with(user("tester")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.causes[0].serviceId").value("zz-diag-database"))
                // The analysis covers the whole failing chain: the backend and the website above it.
                .andExpect(jsonPath("$.affected.length()").value(2));
    }

    @Test
    void aHealthyServiceHasNothingToAnalyse() throws Exception {
        mvc.perform(get("/api/services/zz-diag-other/diagnosis").with(user("tester")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.state").value("healthy"))
                .andExpect(jsonPath("$.causes.length()").value(0));
    }

    @Test
    void sampleIncidentsAreMarkedAsSamplesNotAnalysed() throws Exception {
        Optional<IncidentEntity> sample = incidents.findAll().stream()
                .filter(i -> "sample".equals(i.getSource())).findFirst();
        assumeTrue(sample.isPresent(), "no sample incidents in this database");

        mvc.perform(get("/api/incidents/{id}/diagnosis", sample.get().getId()).with(user("tester")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.state").value("sample"));
    }

    @Test
    void unknownThingsAreNotFound() throws Exception {
        mvc.perform(get("/api/incidents/INC-0000/diagnosis").with(user("tester"))).andExpect(status().isNotFound());
        mvc.perform(get("/api/services/zz-no-such/diagnosis").with(user("tester"))).andExpect(status().isNotFound());
    }

    @Test
    void anotherAccountCannotSeeMyIncidentsOrServices() throws Exception {
        mvc.perform(get("/api/incidents/INC-9998/diagnosis").with(user("stranger"))).andExpect(status().isNotFound());
        mvc.perform(get("/api/incidents/INC-9998").with(user("stranger"))).andExpect(status().isNotFound());
        mvc.perform(get("/api/services/zz-diag-website").with(user("stranger"))).andExpect(status().isNotFound());
        mvc.perform(get("/api/services/zz-diag-website/diagnosis").with(user("stranger"))).andExpect(status().isNotFound());
        mvc.perform(get("/api/incidents/INC-9998/postmortem").with(user("stranger"))).andExpect(status().isNotFound());
        String list = mvc.perform(get("/api/services").with(user("stranger")))
                .andReturn().getResponse().getContentAsString();
        assertFalse(list.contains("zz-diag"), "another account's services are never listed");
        String incidentsList = mvc.perform(get("/api/incidents").with(user("stranger")))
                .andReturn().getResponse().getContentAsString();
        assertFalse(incidentsList.contains("INC-9998"));
    }

    @Test
    void anIncidentCanBeAcknowledgedAndNotedAndAReportDrafted() throws Exception {
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .post("/api/incidents/INC-9998/acknowledge").with(user("tester")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.acknowledgedBy").value("tester"));

        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .post("/api/incidents/INC-9998/notes").with(user("tester"))
                        .contentType("application/json").content("{\"text\":\"Restarted the | database\"}"))
                .andExpect(status().isCreated());
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .post("/api/incidents/INC-9998/notes").with(user("tester"))
                        .contentType("application/json").content("{\"text\":\"   \"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/incidents/INC-9998/notes").with(user("tester")))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].text").value("Restarted the | database"));

        String md = mapper.readTree(mvc.perform(get("/api/incidents/INC-9998/postmortem").with(user("tester")))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString()).get("markdown").asText();
        assertTrue(md.startsWith("# Incident report: ZZ Diag Website is down"), md);
        assertTrue(md.contains("Likely cause: ZZ Diag Database"), md);
        assertTrue(md.contains("Restarted the / database"), "notes are in the timeline, made table-safe");
        assertTrue(md.contains("| Acknowledged |"));
        assertTrue(md.contains("(fill in"), "the human parts are left as prompts");
        assertFalse(md.toLowerCase().contains("example.invalid"), "no addresses in the report");
    }

    @Test
    void theAnalysisNeedsALogin() throws Exception {
        mvc.perform(get("/api/incidents/INC-9998/diagnosis")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/services/zz-diag-website/diagnosis")).andExpect(status().isUnauthorized());
    }

    @Test
    void theAnalysisNeverContainsKeysHashesOrAddresses() throws Exception {
        String body = mvc.perform(get("/api/incidents/INC-9998/diagnosis").with(user("tester")))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString().toLowerCase();

        assertFalse(body.contains("example.invalid"), "must not reveal check addresses");
        assertFalse(body.contains("hash"));
        assertFalse(body.contains("rce_"));
    }
}
