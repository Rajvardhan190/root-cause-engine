package com.rootcause.server.auth;

import com.rootcause.server.security.SecurityConfig;
import com.rootcause.server.user.Role;
import com.rootcause.server.user.User;
import com.rootcause.server.user.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Accounts from before the stronger password hashing keep working and are upgraded when they log in. */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class PasswordHashUpgradeIntegrationTest {

    @Autowired
    private MockMvc mvc;
    @Autowired
    private UserRepository users;

    @Test
    void anOldCost10HashStillLogsInAndIsUpgradedToCost12() throws Exception {
        String email = "zz-oldhash-" + UUID.randomUUID() + "@test.local";
        String oldHash = new BCryptPasswordEncoder(10).encode("Right-Pass-123");
        assertTrue(oldHash.startsWith("$2a$10$"), oldHash);
        users.save(new User("Z", email, "Z", oldHash, Role.USER));

        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"Right-Pass-123\"}"))
                .andExpect(status().isOk());

        String newHash = users.findByEmail(email).orElseThrow().getPasswordHash();
        assertTrue(newHash.startsWith("$2a$" + SecurityConfig.BCRYPT_COST + "$"), "upgraded: " + newHash);

        // And the upgraded hash works for the next login.
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"Right-Pass-123\"}"))
                .andExpect(status().isOk());
    }
}
