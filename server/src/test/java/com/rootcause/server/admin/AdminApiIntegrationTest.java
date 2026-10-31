package com.rootcause.server.admin;

import com.rootcause.server.catalog.ServiceEntity;
import com.rootcause.server.catalog.ServiceFactory;
import com.rootcause.server.catalog.ServiceRepository;
import com.rootcause.server.user.Role;
import com.rootcause.server.user.User;
import com.rootcause.server.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * End-to-end check of the admin console API against the real application and
 * the local PostgreSQL database. Runs inside a transaction that is rolled back,
 * so no accounts, projects or log lines are left behind.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class AdminApiIntegrationTest {

    @Autowired
    private MockMvc mvc;
    @Autowired
    private UserRepository users;
    @Autowired
    private ServiceRepository services;

    private User admin;
    private User member;

    @BeforeEach
    void setUp() {
        String tag = UUID.randomUUID().toString().substring(0, 8);
        admin = users.save(new User("ZZ Admin", "zz-admin-" + tag + "@test.local", "ZZ", "hash", Role.ADMIN));
        member = users.save(new User("ZZ Member", "zz-member-" + tag + "@test.local", "ZZ", "hash", Role.USER));
    }

    private static RequestPostProcessor as(User user) {
        return authentication(new UsernamePasswordAuthenticationToken(
                user, null, List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole().name()))));
    }

    @Test
    void anOrdinaryUserIsBlockedFromEveryAdminRoute() throws Exception {
        mvc.perform(get("/api/admin/stats").with(as(member))).andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/users").with(as(member))).andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/audit").with(as(member))).andExpect(status().isForbidden());
        mvc.perform(delete("/api/admin/users/" + admin.getId()).with(as(member))).andExpect(status().isForbidden());
        mvc.perform(put("/api/admin/users/" + member.getId() + "/role").with(as(member))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"role\":\"admin\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void anonymousVisitorsGetUnauthorized() throws Exception {
        mvc.perform(get("/api/admin/stats")).andExpect(status().isUnauthorized());
    }

    @Test
    void anAdminSeesRealPlatformStats() throws Exception {
        mvc.perform(get("/api/admin/stats").with(as(admin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.databaseOk").value(true))
                .andExpect(jsonPath("$.users").isNumber())
                .andExpect(jsonPath("$.admins").isNumber())
                .andExpect(jsonPath("$.javaVersion").isNotEmpty())
                .andExpect(jsonPath("$.uptimeSeconds").isNumber());
    }

    @Test
    void theUserListMarksYouAndNeverLeaksPasswords() throws Exception {
        String body = mvc.perform(get("/api/admin/users").with(as(admin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.email == '" + admin.getEmail() + "')].you").value(true))
                .andExpect(jsonPath("$[?(@.email == '" + member.getEmail() + "')].you").value(false))
                .andReturn().getResponse().getContentAsString();
        assertFalse(body.toLowerCase().contains("hash"), "the response must not contain password hashes");
    }

    @Test
    void anAdminCanPromoteAndDemoteAndItIsLogged() throws Exception {
        mvc.perform(put("/api/admin/users/" + member.getId() + "/role").with(as(admin))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"role\":\"admin\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("admin"));

        mvc.perform(put("/api/admin/users/" + member.getId() + "/role").with(as(admin))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"role\":\"user\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("user"));

        mvc.perform(get("/api/admin/audit").with(as(admin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].action").value("USER_ROLE_CHANGED"))
                .andExpect(jsonPath("$[0].actor").value(admin.getEmail()))
                .andExpect(jsonPath("$[0].target").value(member.getEmail()));
    }

    @Test
    void anAdminCannotChangeOrDeleteTheirOwnAccount() throws Exception {
        mvc.perform(put("/api/admin/users/" + admin.getId() + "/role").with(as(admin))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"role\":\"user\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("You can't change your own role."));

        mvc.perform(delete("/api/admin/users/" + admin.getId()).with(as(admin)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("You can't delete your own account."));
    }

    @Test
    void anUnknownRoleIsRejected() throws Exception {
        mvc.perform(put("/api/admin/users/" + member.getId() + "/role").with(as(admin))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"role\":\"superuser\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void anAdminCanDeleteAUser() throws Exception {
        mvc.perform(delete("/api/admin/users/" + member.getId()).with(as(admin)))
                .andExpect(status().isNoContent());
        assertFalse(users.existsById(member.getId()));

        mvc.perform(get("/api/admin/audit").with(as(admin)))
                .andExpect(jsonPath("$[0].action").value("USER_DELETED"));
    }

    @Test
    void anAdminCanCreateAOneTimeResetCode() throws Exception {
        mvc.perform(post("/api/admin/users/" + member.getId() + "/reset-code").with(as(admin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(member.getEmail()))
                .andExpect(jsonPath("$.code").isNotEmpty())
                .andExpect(jsonPath("$.validMinutes").value(30));
    }

    @Test
    void anAdminCanSeeAndDeleteAWholeProject() throws Exception {
        for (String part : List.of("ZZ Proj Website", "ZZ Proj Backend")) {
            ServiceEntity s = ServiceFactory.newBlank(services, part);
            s.setProject("ZZ Proj");
            s.setDescription("Test part of a project");
            s.setHealthCheckUrl("https://example.com");
            services.save(s);
        }

        mvc.perform(get("/api/admin/projects").with(as(admin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.name == 'ZZ Proj')].parts.length()").value(2));

        mvc.perform(delete("/api/admin/projects").param("name", "ZZ Proj").with(as(admin)))
                .andExpect(status().isNoContent());
        assertFalse(services.existsById("zz-proj-website"));
        assertFalse(services.existsById("zz-proj-backend"));

        mvc.perform(delete("/api/admin/projects").param("name", "ZZ Proj").with(as(admin)))
                .andExpect(status().isNotFound());
    }

    @Test
    void historyCleanupReportsHowManyWereRemoved() throws Exception {
        mvc.perform(post("/api/admin/maintenance/prune").with(as(admin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.deleted").isNumber());
        assertTrue(true);
    }
}
