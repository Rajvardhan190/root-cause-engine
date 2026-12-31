package com.rootcause.server.web;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.forwardedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** The hosted, demo-only set-up: this server also serves the website, and new accounts are refused. */
@SpringBootTest(properties = "app.signup.enabled=false")
@AutoConfigureMockMvc
@Transactional
class DemoOnlySiteIntegrationTest {

    @TempDir
    static Path site;

    @DynamicPropertySource
    static void website(DynamicPropertyRegistry registry) throws IOException {
        Files.writeString(site.resolve("index.html"), "<p>the website</p>");
        Files.createDirectories(site.resolve("assets"));
        Files.writeString(site.resolve("assets/app-abc.js"), "1");
        registry.add("app.website.dir", site::toString);
    }

    @Autowired
    private MockMvc mvc;

    @Test
    void pagesAreServedWithTheWebsitesOwnPolicy() throws Exception {
        mvc.perform(get("/")).andExpect(status().isOk()).andExpect(forwardedUrl("/index.html"));
        mvc.perform(get("/incidents/INC-1")).andExpect(status().isOk())
                .andExpect(content().string(containsString("the website")))
                .andExpect(header().string("Content-Security-Policy", containsString("script-src 'self'")))
                .andExpect(header().string("X-Frame-Options", "DENY"))
                .andExpect(header().string("Cache-Control", "no-cache"));
        mvc.perform(get("/assets/app-abc.js")).andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", containsString("immutable")));
    }

    /** Some hosts give every file the same old date, also after an update. */
    @Test
    void returningVisitorsGetTheUpdatedPage() throws Exception {
        for (String page : new String[]{"/index.html", "/pricing"}) {
            mvc.perform(get(page).header("If-Modified-Since", "Fri, 01 Jan 2100 00:00:00 GMT"))
                    .andExpect(status().isOk())
                    .andExpect(header().doesNotExist("Last-Modified"))
                    .andExpect(content().string(containsString("the website")));
        }
    }

    @Test
    void missingFilesAreNotAnsweredWithAPage() throws Exception {
        mvc.perform(get("/missing.js")).andExpect(status().isNotFound());
        mvc.perform(get("/assets/old-file.js")).andExpect(status().isNotFound());
    }

    @Test
    void theApiKeepsItsOwnRules() throws Exception {
        mvc.perform(get("/api/health")).andExpect(status().isOk());
        mvc.perform(get("/api/incidents")).andExpect(status().isUnauthorized())
                .andExpect(header().string("Content-Security-Policy", containsString("default-src 'none'")));
        mvc.perform(get("/api/admin/stats")).andExpect(status().isUnauthorized());
    }

    @Test
    void newAccountsAreRefused() throws Exception {
        mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Z\",\"email\":\"zz-closed@test.local\",\"company\":\"Z\","
                                + "\"password\":\"Right-Pass-123\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message", containsString("closed")));
    }
}
