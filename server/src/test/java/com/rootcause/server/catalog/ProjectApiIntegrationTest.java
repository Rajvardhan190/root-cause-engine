package com.rootcause.server.catalog;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * End-to-end check of the project API against the real application and the
 * local PostgreSQL database. The test runs inside a transaction that is rolled
 * back afterwards, so no rows are left behind. It needs PostgreSQL running
 * (the same one the app uses).
 *
 * "tester" would be on the Free plan (3 checks), so it is made a real,
 * verified, complimentary account here because these tests build bigger
 * projects (complimentary Pro only counts for a verified account).
 */
@SpringBootTest(properties = "app.complimentary-plan-emails=tester")
@AutoConfigureMockMvc
@Transactional
class ProjectApiIntegrationTest {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private com.rootcause.server.user.UserRepository users;

    @org.junit.jupiter.api.BeforeEach
    void testerIsARealVerifiedAccount() {
        if (users.findByEmail("tester").isEmpty()) {
            users.save(new com.rootcause.server.user.User("Tester", "tester", "Test", "hash",
                    com.rootcause.server.user.Role.USER));
        }
    }

    @Autowired
    private ServiceRepository services;

    @Autowired
    private ServiceLinkRepository links;

    private static final String APP_PROJECT = """
            {"kind":"app","name":"ZZ Itest","serverAddress":"localhost:5432","dbHost":"localhost","dbPort":"5432","dbType":"PostgreSQL"}
            """;

    @Test
    void anAppProjectCreatesLinkedServicesWithAKey() throws Exception {
        mvc.perform(post("/api/projects").with(user("tester"))
                        .contentType(MediaType.APPLICATION_JSON).content(APP_PROJECT))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.services.length()").value(3))
                .andExpect(jsonPath("$.appKey").isNotEmpty())
                .andExpect(jsonPath("$.appServiceId").value("zz-itest-app"))
                // App -> Database (no backend was given); the server has no link.
                .andExpect(jsonPath("$.links.length()").value(1))
                .andExpect(jsonPath("$.links[0].from").value("zz-itest-app"))
                .andExpect(jsonPath("$.links[0].to").value("zz-itest-database"));

        assertTrue(services.existsById("zz-itest-server"));
        assertTrue(links.existsByFromServiceIdAndToServiceId("zz-itest-app", "zz-itest-database"));
    }

    @Test
    void theCreatedPartsAreCheckedForRealAndKeepTheirRole() throws Exception {
        mvc.perform(post("/api/projects").with(user("tester"))
                        .contentType(MediaType.APPLICATION_JSON).content(APP_PROJECT))
                .andExpect(status().isCreated());

        // PostgreSQL really is listening on 5432, so the first real check says healthy.
        mvc.perform(get("/api/services/zz-itest-database").with(user("tester")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("healthy"))
                .andExpect(jsonPath("$.monitored").value(true))
                .andExpect(jsonPath("$.role").value("database"))
                .andExpect(jsonPath("$.project").value("ZZ Itest"))
                .andExpect(jsonPath("$.checkType").value("TCP"));

        // The app part has no address; it waits for its first report.
        mvc.perform(get("/api/services/zz-itest-app").with(user("tester")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pushEnabled").value(true))
                .andExpect(jsonPath("$.role").value("app"));
    }

    @Test
    void badInputIsRejectedWithAClearMessageAndNothingIsSaved() throws Exception {
        String bad = """
                {"kind":"website","name":"ZZ Bad","frontendUrl":"shop.com","serverAddress":"no port here"}
                """;
        mvc.perform(post("/api/projects").with(user("tester"))
                        .contentType(MediaType.APPLICATION_JSON).content(bad))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.startsWith("Server:")));

        assertTrue(!services.existsById("zz-bad-website"));
    }

    @Test
    void theLinksApiRefusesLoopsAndDuplicates() throws Exception {
        mvc.perform(post("/api/projects").with(user("tester"))
                        .contentType(MediaType.APPLICATION_JSON).content(APP_PROJECT))
                .andExpect(status().isCreated());

        // The reverse of the existing App -> Database link would be a loop.
        mvc.perform(post("/api/service-links").with(user("tester"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"from\":\"zz-itest-database\",\"to\":\"zz-itest-app\"}"))
                .andExpect(status().isBadRequest());

        // The same link again is a duplicate.
        mvc.perform(post("/api/service-links").with(user("tester"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"from\":\"zz-itest-app\",\"to\":\"zz-itest-database\"}"))
                .andExpect(status().isConflict());

        // A new, sensible link works.
        mvc.perform(post("/api/service-links").with(user("tester"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"from\":\"zz-itest-app\",\"to\":\"zz-itest-server\"}"))
                .andExpect(status().isCreated());
    }

    @Test
    void addingABackendLaterRelinksTheChainThroughIt() throws Exception {
        mvc.perform(post("/api/projects").with(user("tester"))
                        .contentType(MediaType.APPLICATION_JSON).content(APP_PROJECT))
                .andExpect(status().isCreated());
        // Before: App -> Database (no backend). Add a backend whose address refuses connections.
        assertTrue(links.existsByFromServiceIdAndToServiceId("zz-itest-app", "zz-itest-database"));

        mvc.perform(post("/api/projects/{name}/parts", "ZZ Itest").with(user("tester"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"backend\",\"address\":\"http://localhost:1/health\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.services[0].role").value("backend"))
                .andExpect(jsonPath("$.services[0].project").value("ZZ Itest"));

        // After: App -> Backend -> Database and Backend -> Server; the shortcut is gone.
        assertTrue(links.existsByFromServiceIdAndToServiceId("zz-itest-app", "zz-itest-backend"));
        assertTrue(links.existsByFromServiceIdAndToServiceId("zz-itest-backend", "zz-itest-database"));
        assertTrue(links.existsByFromServiceIdAndToServiceId("zz-itest-backend", "zz-itest-server"));
        assertTrue(!links.existsByFromServiceIdAndToServiceId("zz-itest-app", "zz-itest-database"));
    }

    @Test
    void checkSettingsCanBeChangedAndAreValidated() throws Exception {
        mvc.perform(post("/api/projects").with(user("tester"))
                        .contentType(MediaType.APPLICATION_JSON).content(APP_PROJECT))
                .andExpect(status().isCreated());

        // The interval can change for a port check.
        mvc.perform(put("/api/services/zz-itest-server").with(user("tester"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"checkIntervalSeconds\":60}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.checkIntervalSeconds").value(60));

        // An interval that isn't offered is refused.
        mvc.perform(put("/api/services/zz-itest-server").with(user("tester"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"checkIntervalSeconds\":7}"))
                .andExpect(status().isBadRequest());

        // A status code or keyword makes no sense for a port check.
        mvc.perform(put("/api/services/zz-itest-server").with(user("tester"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"expectedStatus\":200}"))
                .andExpect(status().isBadRequest());

        // For a website check, both are accepted, and can be cleared again.
        mvc.perform(post("/api/projects/{name}/parts", "ZZ Itest").with(user("tester"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"backend\",\"address\":\"http://localhost:1/health\"}"))
                .andExpect(status().isCreated());
        mvc.perform(put("/api/services/zz-itest-backend").with(user("tester"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"expectedStatus\":200,\"keyword\":\"ok\",\"checkIntervalSeconds\":300}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.expectedStatus").value(200))
                .andExpect(jsonPath("$.keyword").value("ok"))
                .andExpect(jsonPath("$.checkIntervalSeconds").value(300));
        mvc.perform(put("/api/services/zz-itest-backend").with(user("tester"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"expectedStatus\":0,\"keyword\":\"\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.expectedStatus").doesNotExist())
                .andExpect(jsonPath("$.keyword").doesNotExist());
    }

    @Test
    void aProjectCanOnlyHaveOnePartOfEachKind() throws Exception {
        mvc.perform(post("/api/projects").with(user("tester"))
                        .contentType(MediaType.APPLICATION_JSON).content(APP_PROJECT))
                .andExpect(status().isCreated());

        mvc.perform(post("/api/projects/{name}/parts", "ZZ Itest").with(user("tester"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"database\",\"dbHost\":\"localhost\",\"dbPort\":\"5432\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("This project already has a Database."));

        // The project already has an app, so it can't also get a website.
        mvc.perform(post("/api/projects/{name}/parts", "ZZ Itest").with(user("tester"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"frontend\",\"address\":\"shop.com\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("This project already has a website or app."));
    }

    @Test
    void addingAPartToAnUnknownProjectIsNotFound() throws Exception {
        mvc.perform(post("/api/projects/{name}/parts", "ZZ Nope").with(user("tester"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"backend\",\"address\":\"api.shop.com\"}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void twoAccountsCanUseTheSameProjectNameButOneAccountCannotRepeatIt() throws Exception {
        String body = "{\"kind\":\"app\",\"name\":\"ZZ Same Name\"}";
        mvc.perform(post("/api/projects").with(user("zz-first")).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated());
        // Another person may call their project the same thing.
        mvc.perform(post("/api/projects").with(user("zz-second")).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated());
        // The same person twice is refused, with a hint about "Add a part".
        mvc.perform(post("/api/projects").with(user("zz-first")).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("You already have a project")));
        // Each one only sees and changes its own.
        mvc.perform(post("/api/projects/{name}/parts", "ZZ Same Name").with(user("zz-second"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"backend\",\"address\":\"http://localhost:1/health\"}"))
                .andExpect(status().isCreated());
        String first = mvc.perform(get("/api/services").with(user("zz-first")))
                .andReturn().getResponse().getContentAsString();
        assertTrue(!first.contains("ZZ Same Name Backend"), "the second account's new part stays in its own project");
        // Both can switch on a status page for their own project.
        mvc.perform(put("/api/status-pages/{p}", "ZZ Same Name").with(user("zz-first"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"enabled\":true}"))
                .andExpect(status().isOk());
        mvc.perform(put("/api/status-pages/{p}", "ZZ Same Name").with(user("zz-second"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"enabled\":true}"))
                .andExpect(status().isOk());
    }

    @Test
    void theProjectApiNeedsALogin() throws Exception {
        mvc.perform(post("/api/projects").contentType(MediaType.APPLICATION_JSON).content(APP_PROJECT))
                .andExpect(status().isUnauthorized());
    }
}
