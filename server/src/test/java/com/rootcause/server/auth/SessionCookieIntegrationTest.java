package com.rootcause.server.auth;

import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** The website's login session: an HttpOnly cookie, and changes need the anti-forgery header. */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class SessionCookieIntegrationTest {

    @Autowired
    private MockMvc mvc;

    private Cookie signUpAndGetCookie() throws Exception {
        String email = "zz-cookie-" + UUID.randomUUID() + "@test.local";
        MvcResult result = mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Z\",\"email\":\"" + email + "\",\"company\":\"Z\",\"password\":\"Right-Pass-123\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String setCookie = result.getResponse().getHeader("Set-Cookie");
        assertNotNull(setCookie, "sign-up sets the session cookie");
        assertTrue(setCookie.contains("HttpOnly"), setCookie);
        assertTrue(setCookie.contains("SameSite=Strict"), setCookie);
        assertTrue(setCookie.contains("Path=/api"), setCookie);
        return new Cookie("rce_session", result.getResponse().getCookie("rce_session").getValue());
    }

    @Test
    void theCookieSignsTheBrowserIn() throws Exception {
        Cookie session = signUpAndGetCookie();
        mvc.perform(get("/api/auth/me").cookie(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").exists());
    }

    @Test
    void aChangeWithoutTheAntiForgeryHeaderIsNotSignedIn() throws Exception {
        Cookie session = signUpAndGetCookie();
        // What a forged request from another website would look like: the cookie, but no header.
        mvc.perform(post("/api/account/sign-out-everywhere").cookie(session))
                .andExpect(status().isUnauthorized());
        // The website's own request carries the header.
        mvc.perform(post("/api/account/sign-out-everywhere").cookie(session).header("X-Requested-With", "rce"))
                .andExpect(status().isOk())
                // The renewed session goes into a new cookie, never into the body where a script could read it.
                .andExpect(jsonPath("$.token").doesNotExist());
    }

    @Test
    void loggingOutRemovesTheCookie() throws Exception {
        String setCookie = mvc.perform(post("/api/auth/logout")).andExpect(status().isNoContent())
                .andReturn().getResponse().getHeader("Set-Cookie");
        assertNotNull(setCookie);
        assertTrue(setCookie.contains("Max-Age=0"), setCookie);
    }
}
