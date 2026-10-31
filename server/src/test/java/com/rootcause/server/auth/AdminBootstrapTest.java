package com.rootcause.server.auth;

import com.rootcause.server.user.Role;
import com.rootcause.server.user.User;
import com.rootcause.server.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class AdminBootstrapTest {

    private static final String EMAIL = "owner@example.com";
    private UserRepository users;

    @BeforeEach
    void setUp() {
        users = mock(UserRepository.class);
        when(users.findByEmail(EMAIL)).thenReturn(Optional.empty());
    }

    private AdminBootstrap boot(String password) {
        return new AdminBootstrap(users, new BCryptPasswordEncoder(4), EMAIL, password);
    }

    @Test
    void theOwnersVerifiedAccountIsMadeAdmin() {
        User owner = new User("Owner", EMAIL, "Co", "hash", Role.USER);
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(owner));
        boot("").run(null);
        assertEquals(Role.ADMIN, owner.getRole());
        verify(users).save(owner);
    }

    @Test
    void anUnverifiedAccountWithTheAdminEmailIsNotPromoted() {
        User squatter = new User("Someone", EMAIL, "Co", "hash", Role.USER);
        squatter.setEmailVerified(false);
        when(users.findByEmail(EMAIL)).thenReturn(Optional.of(squatter));
        boot("").run(null);
        assertEquals(Role.USER, squatter.getRole());
        verify(users, never()).save(any());
    }

    @Test
    void onANewServerTheAdminIsCreatedOnlyWithALongInitialPassword() {
        boot("short").run(null);
        verify(users, never()).save(any());

        boot("a-long-enough-initial-password").run(null);
        ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);
        verify(users).save(saved.capture());
        assertEquals(Role.ADMIN, saved.getValue().getRole());
        assertEquals(EMAIL, saved.getValue().getEmail());
    }
}
