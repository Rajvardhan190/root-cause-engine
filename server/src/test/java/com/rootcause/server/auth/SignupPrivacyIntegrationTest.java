package com.rootcause.server.auth;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * With email set up, signing up with an email that already has an account looks exactly like a new
 * sign-up ("check your email"), so the form can't be used to find out who has an account.
 * (The mail server here doesn't exist; sending just fails quietly.)
 */
@SpringBootTest(properties = {"app.mail.host=localhost", "app.mail.port=1", "app.mail.from=test@example.invalid"})
@AutoConfigureMockMvc
@Transactional
class SignupPrivacyIntegrationTest {

    @Autowired
    private MockMvc mvc;
    @Autowired
    private ObjectMapper mapper;

    private JsonNode signup(String email) throws Exception {
        String body = mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Z\",\"email\":\"" + email + "\",\"company\":\"Z\",\"password\":\"Right-Pass-123\"}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return mapper.readTree(body);
    }

    private String verifyAnswer(String ticket) throws Exception {
        return mvc.perform(post("/api/auth/verify-email").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"ticket\":\"" + ticket + "\",\"code\":\"000000\"}"))
                .andExpect(status().isUnauthorized())
                .andReturn().getResponse().getContentAsString();
    }

    @Test
    void aTakenEmailGetsTheSameAnswerAsANewOne() throws Exception {
        String email = "zz-privacy-" + UUID.randomUUID() + "@test.local";
        JsonNode first = signup(email);   // a real new account
        JsonNode second = signup(email);  // the same email again

        assertEquals(first.get("verificationRequired"), second.get("verificationRequired"));
        assertEquals(true, second.get("verificationRequired").asBoolean());
        // A wrong code on the real account and any code on the "taken" one answer the same.
        assertEquals(mapper.readTree(verifyAnswer(first.get("ticket").asText())).get("message"),
                mapper.readTree(verifyAnswer(second.get("ticket").asText())).get("message"));
    }
}
