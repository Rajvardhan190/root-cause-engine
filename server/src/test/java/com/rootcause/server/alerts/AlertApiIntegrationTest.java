package com.rootcause.server.alerts;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.rootcause.server.catalog.CheckResultEntity;
import com.rootcause.server.catalog.CheckResultRepository;
import com.rootcause.server.catalog.ServiceEntity;
import com.rootcause.server.catalog.ServiceFactory;
import com.rootcause.server.catalog.ServiceLinkEntity;
import com.rootcause.server.catalog.ServiceLinkRepository;
import com.rootcause.server.catalog.ServiceRepository;
import com.rootcause.server.incidents.IncidentEntity;
import com.rootcause.server.incidents.IncidentRepository;
import com.rootcause.server.user.Role;
import com.rootcause.server.user.User;
import com.rootcause.server.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.atLeast;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * End-to-end check of alerts against the real application and PostgreSQL, with
 * a fake web sender so nothing really leaves the machine. A database that fails
 * first takes a backend and a website down: three incidents, which must become
 * ONE message that names the database. Runs in a rolled-back transaction.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class AlertApiIntegrationTest {

    private static final String WEBHOOK = "https://discord.com/api/webhooks/123456789012345678/abcDEF_ghi-JKLmnop0123456789";
    private static final String CREATE = "{\"kind\":\"discord\",\"name\":\"ZZ Team Discord\",\"webhookUrl\":\"" + WEBHOOK + "\"}";

    @Autowired private MockMvc mvc;
    @Autowired private ObjectMapper mapper;
    @Autowired private AlertDispatcher dispatcher;
    @Autowired private AlertChannelRepository channels;
    @Autowired private AlertLogRepository log;
    @Autowired private ServiceRepository services;
    @Autowired private ServiceLinkRepository links;
    @Autowired private CheckResultRepository checks;
    @Autowired private IncidentRepository incidents;
    @Autowired private UserRepository users;

    @MockBean private HttpPoster poster;

    private User owner;
    private User other;
    private User admin;

    @BeforeEach
    void setUp() throws Exception {
        when(poster.postJson(anyString(), anyString())).thenReturn(204);

        String tag = UUID.randomUUID().toString().substring(0, 8);
        owner = users.save(new User("ZZ Owner", "zz-owner-" + tag + "@test.local", "ZZ", "hash", Role.USER));
        other = users.save(new User("ZZ Other", "zz-other-" + tag + "@test.local", "ZZ", "hash", Role.USER));
        admin = users.save(new User("ZZ Admin", "zz-admin-" + tag + "@test.local", "ZZ", "hash", Role.ADMIN));

        // Website -> Backend -> Database. The database fails first, then the backend, then the website.
        Instant base = Instant.now().minus(7, ChronoUnit.MINUTES);
        part("ZZ Alert Website", "frontend", base, 16, 12);
        part("ZZ Alert Backend", "backend", base, 12, 16);
        part("ZZ Alert Database", "database", base, 8, 20);
        links.save(new ServiceLinkEntity("zz-alert-website", "zz-alert-backend"));
        links.save(new ServiceLinkEntity("zz-alert-backend", "zz-alert-database"));

        incident("INC-9991", "zz-alert-database", "ZZ Alert Database", base.plusSeconds(150));
        incident("INC-9992", "zz-alert-backend", "ZZ Alert Backend", base.plusSeconds(210));
        incident("INC-9993", "zz-alert-website", "ZZ Alert Website", base.plusSeconds(270));
    }

    private void part(String name, String role, Instant base, int up, int down) {
        ServiceEntity s = ServiceFactory.newBlank(services, name);
        s.setDescription("Test part");
        s.setProject("ZZ Alert");
        s.setRole(role);
        s.setHealthCheckUrl("https://example.invalid");
        s.setStatus("critical");
        s.setOwner(owner.getEmail().toLowerCase());
        services.save(s);
        for (int i = 0; i < up + down; i++) {
            checks.save(new CheckResultEntity(s.getId(), base.plusSeconds(15L * i), i < up, i < up ? 40 : 0));
        }
    }

    private IncidentEntity incident(String id, String serviceId, String name, Instant start) {
        IncidentEntity i = IncidentEntity.blank();
        i.setId(id);
        i.setSeverity("critical");
        i.setTitle(name + " is down");
        i.setServiceId(serviceId);
        i.setServiceName(name);
        i.setStartedAt("2026-10-22 14:00");
        i.setStartedAtIso(start.toString());
        i.setWorkflowStatus("Investigating");
        i.setImpact("High");
        i.setDescription("Requests are failing.");
        i.setDisplayOrder(-300);
        i.setSource("auto");
        return incidents.save(i);
    }

    private static RequestPostProcessor as(User user) {
        return authentication(new UsernamePasswordAuthenticationToken(
                user, null, List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole().name()))));
    }

    private long addChannel(User who) throws Exception {
        String body = mvc.perform(post("/api/alerts/channels").with(as(who))
                        .contentType(MediaType.APPLICATION_JSON).content(CREATE))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return mapper.readTree(body).get("id").asLong();
    }

    /** Every message sent that is about our test parts (real incidents on this machine are ignored). */
    private List<String> sent() throws Exception {
        ArgumentCaptor<String> body = ArgumentCaptor.forClass(String.class);
        verify(poster, atLeast(0)).postJson(anyString(), body.capture());
        return body.getAllValues().stream().filter(b -> b.contains("ZZ Alert")).toList();
    }

    private String contentOf(String json) throws Exception {
        return mapper.readTree(json).get("content").asText();
    }

    private List<AlertLogEntity> logFor(String incidentId) {
        return log.findAll().stream().filter(l -> incidentId.equals(l.getIncidentId())).toList();
    }

    // ------------------------------------------------------------------

    @Test
    void oneOutageSendsOneMessageThatNamesTheDatabase() throws Exception {
        addChannel(owner);

        dispatcher.runOnce(Instant.now());

        List<String> messages = sent();
        assertEquals(1, messages.size(), "three incidents from one outage must be ONE alert");
        String text = contentOf(messages.get(0));
        assertTrue(text.startsWith("🔴 ZZ Alert Database is down (INC-9991)"), text);
        assertTrue(text.contains("Likely cause: ZZ Alert Database (high confidence, a best guess)"), text);
        assertTrue(text.contains("Also affected: ZZ Alert Backend and ZZ Alert Website"), text);
        assertTrue(text.contains("Try first: Restart the database service (possible fix, not guaranteed)"), text);
        assertTrue(text.contains("/incidents/INC-9991"), text);

        assertEquals("SENT", logFor("INC-9991").get(0).getStatus());
        assertEquals("COVERED", logFor("INC-9992").get(0).getStatus());
        assertEquals("COVERED", logFor("INC-9993").get(0).getStatus());
    }

    @Test
    void runningAgainNeverRepeatsTheAlert() throws Exception {
        addChannel(owner);
        dispatcher.runOnce(Instant.now());
        dispatcher.runOnce(Instant.now());
        dispatcher.runOnce(Instant.now());

        assertEquals(1, sent().size());
    }

    @Test
    void aRecoveryGetsOneRecoveredMessage() throws Exception {
        addChannel(owner);
        dispatcher.runOnce(Instant.now());

        IncidentEntity db = incidents.findById("INC-9991").orElseThrow();
        db.setResolvedAt(Instant.now().toString());
        db.setWorkflowStatus("Resolved");
        db.setDescription(db.getDescription() + " Recovered after 5 minutes.");
        incidents.save(db);

        dispatcher.runOnce(Instant.now());
        dispatcher.runOnce(Instant.now());

        List<String> messages = sent();
        assertEquals(2, messages.size(), "one alert, then one recovery");
        assertTrue(contentOf(messages.get(1)).startsWith("✅ ZZ Alert Database recovered after"), contentOf(messages.get(1)));
    }

    @Test
    void anIncidentClosedBecauseTheMonitorWasRemovedIsNotCalledARecovery() throws Exception {
        addChannel(owner);
        dispatcher.runOnce(Instant.now());

        IncidentEntity db = incidents.findById("INC-9991").orElseThrow();
        db.setResolvedAt(Instant.now().toString());
        db.setWorkflowStatus("Resolved");
        db.setDescription(db.getDescription() + " The monitor was removed.");
        incidents.save(db);

        dispatcher.runOnce(Instant.now());
        assertEquals(1, sent().size(), "no 'recovered' message for a removed monitor");
    }

    @Test
    void aPartThatJustAlertedIsNotAlertedAboutAgainStraightAway() throws Exception {
        addChannel(owner);
        dispatcher.runOnce(Instant.now());

        incident("INC-9994", "zz-alert-database", "ZZ Alert Database", Instant.now().minusSeconds(60));
        dispatcher.runOnce(Instant.now());

        assertEquals(1, sent().size());
        assertEquals("THROTTLED", logFor("INC-9994").get(0).getStatus());
    }

    @Test
    void aSwitchedOffChannelGetsNothing() throws Exception {
        long id = addChannel(owner);
        mvc.perform(put("/api/alerts/channels/{id}", id).with(as(owner))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"enabled\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enabled").value(false));

        dispatcher.runOnce(Instant.now());

        assertTrue(sent().isEmpty());
        assertTrue(logFor("INC-9991").isEmpty());
    }

    @Test
    void incidentsThatAreTooOldOrTooYoungAreLeftAlone() throws Exception {
        addChannel(owner);
        incident("INC-9995", "zz-alert-website", "ZZ Alert Website", Instant.now().minus(30, ChronoUnit.MINUTES));
        incident("INC-9996", "zz-alert-backend", "ZZ Alert Backend", Instant.now().minusSeconds(5));

        dispatcher.runOnce(Instant.now());

        assertTrue(logFor("INC-9995").isEmpty(), "older than 15 minutes: not news any more");
        assertTrue(logFor("INC-9996").isEmpty(), "younger than 20 seconds: wait for the chain to settle");
    }

    @Test
    void aFailedSendIsRecordedAndNotRetriedForever() throws Exception {
        when(poster.postJson(anyString(), anyString())).thenReturn(500);
        long id = addChannel(owner);

        dispatcher.runOnce(Instant.now());
        dispatcher.runOnce(Instant.now());

        assertEquals(1, sent().size(), "one attempt only");
        assertEquals("FAILED", logFor("INC-9991").get(0).getStatus());
        assertEquals("failed", channels.findById(id).orElseThrow().getLastStatus());
    }

    @Test
    void theTestButtonSendsATestMessageAndReportsTrouble() throws Exception {
        long id = addChannel(owner);

        mvc.perform(post("/api/alerts/channels/{id}/test", id).with(as(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ok").value(true));
        ArgumentCaptor<String> body = ArgumentCaptor.forClass(String.class);
        verify(poster, atLeast(1)).postJson(anyString(), body.capture());
        assertTrue(body.getAllValues().stream().anyMatch(b -> b.contains("Test alert from Root-Cause Engine")));

        when(poster.postJson(anyString(), anyString())).thenReturn(404);
        mvc.perform(post("/api/alerts/channels/{id}/test", id).with(as(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ok").value(false))
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("doesn't exist any more")));
        mvc.perform(get("/api/alerts/channels").with(as(owner)))
                .andExpect(jsonPath("$[?(@.id == " + id + ")].lastStatus").value("failed"));
    }

    @Test
    void theSecretIsEncryptedInTheDatabaseAndNeverReturned() throws Exception {
        long id = addChannel(owner);

        AlertChannelEntity stored = channels.findById(id).orElseThrow();
        assertFalse(stored.getTargetEncrypted().contains("abcDEF"), "stored encrypted");
        assertFalse(stored.getTargetEncrypted().contains("discord.com"));

        String list = mvc.perform(get("/api/alerts/channels").with(as(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == " + id + ")].hint").value("Discord webhook ending …6789"))
                .andReturn().getResponse().getContentAsString();
        assertFalse(list.contains("abcDEF"), "the API only ever returns the masked hint");
        assertFalse(list.contains("webhooks/"));
    }

    @Test
    void aChannelIsPrivateToTheAccountThatAddedIt() throws Exception {
        long id = addChannel(owner);

        // Other accounts (admins included) can't see, change, test or remove it: it looks like it doesn't exist.
        mvc.perform(get("/api/alerts/channels").with(as(other)))
                .andExpect(jsonPath("$[?(@.id == " + id + ")]").isEmpty());
        mvc.perform(put("/api/alerts/channels/{id}", id).with(as(other))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"enabled\":false}"))
                .andExpect(status().isNotFound());
        mvc.perform(delete("/api/alerts/channels/{id}", id).with(as(admin))).andExpect(status().isNotFound());
        mvc.perform(post("/api/alerts/channels/{id}/test", id).with(as(other))).andExpect(status().isNotFound());

        mvc.perform(put("/api/alerts/channels/{id}", id).with(as(owner))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"enabled\":false}"))
                .andExpect(status().isOk());
        mvc.perform(delete("/api/alerts/channels/{id}", id).with(as(owner))).andExpect(status().isNoContent());
        assertFalse(channels.existsById(id));
    }

    @Test
    void anotherAccountsChannelNeverHearsAboutMyOutage() throws Exception {
        addChannel(other);
        dispatcher.runOnce(Instant.now());
        assertTrue(sent().isEmpty(), "the outage belongs to 'owner', so 'other' gets nothing");
    }

    @Test
    void badInputIsRefusedWithAHelpfulMessage() throws Exception {
        mvc.perform(post("/api/alerts/channels").with(as(owner)).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"kind\":\"discord\",\"name\":\"x\",\"webhookUrl\":\"https://evil.example.com/hook\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("Discord webhook")));

        mvc.perform(post("/api/alerts/channels").with(as(owner)).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"kind\":\"discord\",\"name\":\"  \",\"webhookUrl\":\"" + WEBHOOK + "\"}"))
                .andExpect(status().isBadRequest());

        // Email needs the server owner to have provided SMTP settings, which this test machine has not.
        mvc.perform(post("/api/alerts/channels").with(as(owner)).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"kind\":\"email\",\"name\":\"Mail\",\"email\":\"raj@example.com\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("Email isn't set up")));
    }

    @Test
    void noChannelsMeansNothingHappens() throws Exception {
        dispatcher.runOnce(Instant.now());
        assertTrue(sent().isEmpty());
    }

    @Test
    void theHistoryShowsWhatWasDecided() throws Exception {
        addChannel(owner);
        dispatcher.runOnce(Instant.now());

        String body = mvc.perform(get("/api/alerts/history").with(as(owner)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        JsonNode rows = mapper.readTree(body);
        long sentRows = 0;
        long coveredRows = 0;
        for (JsonNode row : rows) {
            if ("INC-9991".equals(row.path("incidentId").asText()) && "SENT".equals(row.get("status").asText())) sentRows++;
            if (List.of("INC-9992", "INC-9993").contains(row.path("incidentId").asText())
                    && "COVERED".equals(row.get("status").asText())) coveredRows++;
        }
        assertEquals(1, sentRows);
        assertEquals(2, coveredRows);
    }

    @Test
    void alertsNeedALogin() throws Exception {
        mvc.perform(get("/api/alerts/channels")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/alerts/channels").contentType(MediaType.APPLICATION_JSON).content(CREATE))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/alerts/history")).andExpect(status().isUnauthorized());
    }
}
