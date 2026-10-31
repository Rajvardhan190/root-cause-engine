package com.rootcause.server.auth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** The account-security features end to end, with real login tokens. */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class AccountSecurityIntegrationTest {

    private static final String PASSWORD = "Blue-Kettle-Orbit-7";

    @Autowired private MockMvc mvc;
    @Autowired private ObjectMapper mapper;

    private String email;

    private JsonNode json(MockHttpServletRequestBuilder request, int expectedStatus) throws Exception {
        String body = mvc.perform(request).andExpect(status().is(expectedStatus)).andReturn().getResponse().getContentAsString();
        return body.isBlank() ? mapper.createObjectNode() : mapper.readTree(body);
    }

    private String signup() throws Exception {
        email = "zz-acct-" + UUID.randomUUID().toString().substring(0, 8) + "@test.local";
        return json(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON).content(
                "{\"name\":\"Zed\",\"email\":\"" + email + "\",\"company\":\"Z\",\"password\":\"" + PASSWORD + "\"}"), 201)
                .get("token").asText();
    }

    private static MockHttpServletRequestBuilder as(String token, MockHttpServletRequestBuilder r) {
        return r.header("Authorization", "Bearer " + token);
    }

    private static String body(String json) {
        return json;
    }

    @Test
    void changingThePasswordSignsOutOldSessionsAndNeedsTheCurrentOne() throws Exception {
        String old = signup();
        json(as(old, post("/api/account/password")).contentType(MediaType.APPLICATION_JSON)
                .content(body("{\"currentPassword\":\"wrong-one-123\",\"newPassword\":\"Green-Lamp-River-4\"}")), 401);
        json(as(old, post("/api/account/password")).contentType(MediaType.APPLICATION_JSON)
                .content(body("{\"currentPassword\":\"" + PASSWORD + "\",\"newPassword\":\"password123\"}")), 400);
        String fresh = json(as(old, post("/api/account/password")).contentType(MediaType.APPLICATION_JSON)
                .content(body("{\"currentPassword\":\"" + PASSWORD + "\",\"newPassword\":\"Green-Lamp-River-4\"}")), 200)
                .get("token").asText();

        mvc.perform(as(old, get("/api/account"))).andExpect(status().isUnauthorized());
        mvc.perform(as(fresh, get("/api/account"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(email));
        json(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"Green-Lamp-River-4\"}"), 200);
    }

    @Test
    void signOutEverywhereEndsEveryOtherSession() throws Exception {
        String laptop = signup();
        String phone = json(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}"), 200).get("token").asText();
        String here = json(as(laptop, post("/api/account/sign-out-everywhere")), 200).get("token").asText();
        mvc.perform(as(phone, get("/api/services"))).andExpect(status().isUnauthorized());
        mvc.perform(as(laptop, get("/api/services"))).andExpect(status().isUnauthorized());
        mvc.perform(as(here, get("/api/services"))).andExpect(status().isOk());
    }

    @Test
    void twoStepLoginNeedsTheCodeAndRecoveryCodesWorkOnce() throws Exception {
        String token = signup();
        String secret = json(as(token, post("/api/account/two-step/setup")), 200).get("secret").asText();

        json(as(token, post("/api/account/two-step/enable")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"code\":\"000000\"}"), 400);
        String code = Totp.codeAt(secret, Totp.stepAt(Instant.now().getEpochSecond()));
        JsonNode recovery = json(as(token, post("/api/account/two-step/enable")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"code\":\"" + code + "\"}"), 200).get("recoveryCodes");
        assertEquals(TwoStepService.RECOVERY_CODES, recovery.size());

        // The password alone no longer signs in.
        JsonNode first = json(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}"), 200);
        assertTrue(first.get("twoStepRequired").asBoolean());
        assertTrue(first.get("token").isNull());
        String ticket = first.get("ticket").asText();
        // The ticket is not a login token.
        mvc.perform(as(ticket, get("/api/services"))).andExpect(status().isUnauthorized());

        String finish = "{\"ticket\":\"" + ticket + "\",\"code\":\"%s\"}";
        json(post("/api/auth/login/two-step").contentType(MediaType.APPLICATION_JSON).content(finish.formatted("123456")), 401);
        // The code that switched it on was already used, so it can't sign in again.
        json(post("/api/auth/login/two-step").contentType(MediaType.APPLICATION_JSON).content(finish.formatted(code)), 401);
        String recoveryCode = recovery.get(0).asText();
        String signedIn = json(post("/api/auth/login/two-step").contentType(MediaType.APPLICATION_JSON)
                .content(finish.formatted(recoveryCode.toUpperCase())), 200).get("token").asText();
        mvc.perform(as(signedIn, get("/api/account"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.twoStepEnabled").value(true))
                .andExpect(jsonPath("$.recoveryCodesLeft").value(TwoStepService.RECOVERY_CODES - 1));
        json(post("/api/auth/login/two-step").contentType(MediaType.APPLICATION_JSON)
                .content(finish.formatted(recoveryCode)), 401);

        // Turning it off needs the password.
        json(as(signedIn, post("/api/account/two-step/disable")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"password\":\"nope-nope-1\",\"code\":\"" + recovery.get(1).asText() + "\"}"), 401);
        json(as(signedIn, post("/api/account/two-step/disable")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"password\":\"" + PASSWORD + "\",\"code\":\"" + recovery.get(1).asText() + "\"}"), 204);
        assertTrue(json(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}"), 200).get("token").isTextual());
    }

    @Test
    void myDataCanBeDownloadedWithoutSecretsAndTheAccountDeleted() throws Exception {
        String token = signup();
        String key = json(as(token, post("/api/services")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"ZZ Export App\",\"checkType\":\"PUSH\"}"), 201).get("id").asText();
        String apiKey = json(as(token, post("/api/services/" + key + "/ingest-key")), 200).get("key").asText();

        String export = mvc.perform(as(token, get("/api/account/export")))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString("attachment")))
                .andReturn().getResponse().getContentAsString();
        assertTrue(export.contains(email) && export.contains("ZZ Export App"), export);
        assertFalse(export.contains(apiKey) || export.contains("passwordHash") || export.contains("totp"),
                "no secrets in the download");

        json(as(token, delete("/api/account")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"password\":\"not-it-123\"}"), 401);
        json(as(token, delete("/api/account")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"password\":\"" + PASSWORD + "\"}"), 204);
        json(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}"), 401);
        mvc.perform(as(token, get("/api/account"))).andExpect(status().isUnauthorized());
    }

    @Test
    void theApiSendsSecurityHeaders() throws Exception {
        mvc.perform(get("/api/health"))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("X-Frame-Options", "DENY"))
                .andExpect(header().string("Referrer-Policy", "no-referrer"))
                .andExpect(header().string("Content-Security-Policy", org.hamcrest.Matchers.containsString("frame-ancestors 'none'")));
    }
}
