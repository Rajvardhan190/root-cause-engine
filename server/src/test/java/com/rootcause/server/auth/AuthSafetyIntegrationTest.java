package com.rootcause.server.auth;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * The account-safety rules, against the real application: reset codes never go
 * to whoever asks, password guessing is slowed down, and errors come back as
 * what they are (never as a misleading "not logged in").
 */
@SpringBootTest(properties = "app.auth.reset-code-in-response=false")
@AutoConfigureMockMvc
@Transactional
class AuthSafetyIntegrationTest {

    @Autowired private MockMvc mvc;
    @Autowired private ObjectMapper mapper;

    private String signup() throws Exception {
        String email = "zz-safety-" + UUID.randomUUID().toString().substring(0, 8) + "@test.local";
        mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Z\",\"email\":\"" + email + "\",\"company\":\"Z\",\"password\":\"Right-Pass-123\"}"))
                .andExpect(status().isCreated());
        return email;
    }

    @Test
    void aResetCodeIsNeverHandedToWhoeverAsksAndUnknownEmailsLookTheSame() throws Exception {
        String email = signup();
        String known = mvc.perform(post("/api/auth/forgot-password").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").doesNotExist())
                .andReturn().getResponse().getContentAsString();
        String unknown = mvc.perform(post("/api/auth/forgot-password").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"nobody-" + UUID.randomUUID() + "@test.local\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertEquals(mapper.readTree(known).get("message"), mapper.readTree(unknown).get("message"),
                "the answer must not reveal whether an account exists");
    }

    @Test
    void passwordGuessingIsStoppedAfterAFewTries() throws Exception {
        String email = signup();
        for (int i = 0; i < LoginThrottle.MAX_PER_ACCOUNT_AND_ADDRESS; i++) {
            mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                            .content("{\"email\":\"" + email + "\",\"password\":\"guess-" + i + "\"}"))
                    .andExpect(status().isUnauthorized());
        }
        // Now even the right password is refused for a while.
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"Right-Pass-123\"}"))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("wait")));
        // Another account is not affected.
        String other = signup();
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + other + "\",\"password\":\"Right-Pass-123\"}"))
                .andExpect(status().isOk());
    }

    @Test
    void errorsComeBackAsWhatTheyAreNotAsNotLoggedIn() throws Exception {
        mvc.perform(post("/api/services").with(user("tester")).contentType(MediaType.APPLICATION_JSON).content("{bad"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").exists());
        mvc.perform(post("/api/services").with(user("tester")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"" + "n".repeat(300) + "\",\"checkType\":\"PUSH\"}"))
                .andExpect(status().isBadRequest());
        String body = mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"" + "n".repeat(5000) + "\",\"email\":\"zz@test.local\",\"company\":\"c\",\"password\":\"Right-Pass-123\"}"))
                .andExpect(status().isBadRequest())
                .andReturn().getResponse().getContentAsString();
        assertTrue(body.contains("too long"), body);
    }

    @Test
    void theServerNeverChecksItsOwnCloudMetadataAddress() throws Exception {
        mvc.perform(post("/api/services").with(user("tester")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"zz metadata\",\"url\":\"http://169.254.169.254/latest/meta-data/\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("internal network")));
        mvc.perform(post("/api/projects").with(user("tester")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"kind\":\"website\",\"name\":\"zz meta proj\",\"frontendUrl\":\"http://169.254.169.254/\"}"))
                .andExpect(status().isBadRequest());
    }
}
