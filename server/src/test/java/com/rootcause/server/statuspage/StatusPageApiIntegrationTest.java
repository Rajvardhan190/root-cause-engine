package com.rootcause.server.statuspage;

import com.rootcause.server.incidents.IncidentEntity;
import com.rootcause.server.incidents.IncidentRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * End-to-end check of the public status page: turning it on, reading it
 * without logging in, what it must NOT reveal, and turning it off. Runs in a
 * rolled-back transaction against the local PostgreSQL.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class StatusPageApiIntegrationTest {

    @Autowired
    private MockMvc mvc;
    @Autowired
    private IncidentRepository incidents;
    @Autowired
    private StatusPageRepository pages;

    private static final String PROJECT = """
            {"kind":"app","name":"ZZ Status","serverAddress":"localhost:5432","dbHost":"localhost","dbPort":"5432","dbType":"PostgreSQL"}
            """;

    private String createProjectAndEnablePage() throws Exception {
        mvc.perform(post("/api/projects").with(user("tester")).contentType(MediaType.APPLICATION_JSON).content(PROJECT))
                .andExpect(status().isCreated());
        mvc.perform(put("/api/status-pages/{project}", "ZZ Status").with(user("tester"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"enabled\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enabled").value(true));
        return pages.findByOwnerAndProject("tester", "ZZ Status").orElseThrow().getSlug();
    }

    @Test
    void anyoneCanReadAnEnabledPageWithoutLoggingIn() throws Exception {
        String slug = createProjectAndEnablePage();

        mvc.perform(get("/api/public/status/{slug}", slug)) // no login
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.project").value("ZZ Status"))
                .andExpect(jsonPath("$.parts.length()").value(3))
                .andExpect(jsonPath("$.overall").value("healthy"))
                .andExpect(jsonPath("$.updatedAt").isNotEmpty());
    }

    @Test
    void thePublicDataNeverRevealsAddressesHostsOrKeys() throws Exception {
        String slug = createProjectAndEnablePage();

        String body = mvc.perform(get("/api/public/status/{slug}", slug))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString().toLowerCase();

        assertFalse(body.contains("localhost"), "must not reveal the host");
        assertFalse(body.contains("5432"), "must not reveal ports");
        assertFalse(body.contains("tcp://"), "must not reveal check targets");
        assertFalse(body.contains("healthcheckurl"), "must not include the address field");
        assertFalse(body.contains("rce_"), "must not include API keys");
        assertFalse(body.contains("hash"), "must not include key hashes");
        assertFalse(body.contains("zz-status-"), "must not include internal ids");
    }

    @Test
    void partsAreShownByKindNotByInternalName() throws Exception {
        String slug = createProjectAndEnablePage();

        mvc.perform(get("/api/public/status/{slug}", slug))
                .andExpect(jsonPath("$.parts[0].name").value("App"))
                .andExpect(jsonPath("$.parts[1].name").value("Database"))
                .andExpect(jsonPath("$.parts[2].name").value("Server"));
    }

    @Test
    void recentAutomaticIncidentsAreListedWithoutTheirDescription() throws Exception {
        String slug = createProjectAndEnablePage();

        IncidentEntity incident = IncidentEntity.blank();
        incident.setId("INC-9999");
        incident.setSeverity("critical");
        incident.setTitle("ZZ Status Database is down");
        incident.setServiceId("zz-status-database");
        incident.setServiceName("ZZ Status Database");
        incident.setStartedAt("2026-10-17 10:00");
        incident.setStartedAtIso(Instant.now().minusSeconds(600).toString());
        incident.setWorkflowStatus("Investigating");
        incident.setImpact("High");
        incident.setDescription("The server at db.secret-host.internal:5432 is not accepting connections.");
        incident.setDisplayOrder(-100);
        incident.setSource("auto");
        incidents.save(incident);

        String body = mvc.perform(get("/api/public/status/{slug}", slug))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.incidents.length()").value(1))
                .andExpect(jsonPath("$.incidents[0].title").value("ZZ Status Database is down"))
                .andExpect(jsonPath("$.incidents[0].status").value("Ongoing"))
                .andReturn().getResponse().getContentAsString();
        assertFalse(body.contains("secret-host"), "the incident description must stay private");
    }

    @Test
    void switchingThePageOffMakesTheLinkStopWorking() throws Exception {
        String slug = createProjectAndEnablePage();

        mvc.perform(put("/api/status-pages/{project}", "ZZ Status").with(user("tester"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"enabled\":false}"))
                .andExpect(status().isOk());

        mvc.perform(get("/api/public/status/{slug}", slug)).andExpect(status().isNotFound());
    }

    @Test
    void theLinkStaysTheSameWhenSwitchedOffAndOnAgain() throws Exception {
        String slug = createProjectAndEnablePage();
        mvc.perform(put("/api/status-pages/{project}", "ZZ Status").with(user("tester"))
                .contentType(MediaType.APPLICATION_JSON).content("{\"enabled\":false}"));
        mvc.perform(put("/api/status-pages/{project}", "ZZ Status").with(user("tester"))
                .contentType(MediaType.APPLICATION_JSON).content("{\"enabled\":true}"));

        assertTrue(pages.findBySlug(slug).isPresent());
        mvc.perform(get("/api/public/status/{slug}", slug)).andExpect(status().isOk());
    }

    @Test
    void anUnknownLinkIsNotFound() throws Exception {
        mvc.perform(get("/api/public/status/{slug}", "zz-does-not-exist-abc123")).andExpect(status().isNotFound());
    }

    @Test
    void managingPagesNeedsALoginAndARealProject() throws Exception {
        mvc.perform(put("/api/status-pages/{project}", "ZZ Status")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"enabled\":true}"))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/status-pages")).andExpect(status().isUnauthorized());

        mvc.perform(put("/api/status-pages/{project}", "ZZ No Such Project").with(user("tester"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"enabled\":true}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void theLinkEndsInALongRandomSuffix() throws Exception {
        String slug = createProjectAndEnablePage();
        assertTrue(slug.matches("zz-status-[a-z0-9]{10}"), "expected a 10-character random suffix, got " + slug);
    }

    @Test
    void aNewLinkReplacesTheOldOne() throws Exception {
        String oldSlug = createProjectAndEnablePage();

        String body = mvc.perform(post("/api/status-pages/{project}/new-link", "ZZ Status").with(user("tester")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enabled").value(true))
                .andReturn().getResponse().getContentAsString();
        String newSlug = pages.findByOwnerAndProject("tester", "ZZ Status").orElseThrow().getSlug();

        assertFalse(newSlug.equals(oldSlug), "the link must change");
        assertTrue(body.contains(newSlug));
        mvc.perform(get("/api/public/status/{slug}", oldSlug)).andExpect(status().isNotFound());
        mvc.perform(get("/api/public/status/{slug}", newSlug)).andExpect(status().isOk());
    }

    @Test
    void someoneElseCannotChangeYourLink() throws Exception {
        createProjectAndEnablePage();
        mvc.perform(post("/api/status-pages/{project}/new-link", "ZZ Status").with(user("someone-else")))
                .andExpect(status().isNotFound());
    }
}
