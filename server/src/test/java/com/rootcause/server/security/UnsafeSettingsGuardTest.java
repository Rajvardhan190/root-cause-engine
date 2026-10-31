package com.rootcause.server.security;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

class UnsafeSettingsGuardTest {

    @Test
    void localConveniencesAreFineOnYourOwnComputer() {
        assertNull(UnsafeSettingsGuard.problem(true, true, "http://localhost:5173"));
        assertNull(UnsafeSettingsGuard.problem(true, true, "http://127.0.0.1:4173"));
    }

    @Test
    void aServerOthersCanReachRefusesToStartWithThem() {
        assertNotNull(UnsafeSettingsGuard.problem(true, false, "https://rootcause.example.com"));
        assertNotNull(UnsafeSettingsGuard.problem(false, true, "https://rootcause.example.com"));
        assertNull(UnsafeSettingsGuard.problem(false, false, "https://rootcause.example.com"));
        // A look-alike host is not localhost.
        assertNotNull(UnsafeSettingsGuard.problem(true, false, "https://localhost.attacker.com"));
        assertThrows(IllegalStateException.class,
                () -> new UnsafeSettingsGuard(true, false, "https://rootcause.example.com"));
    }
}
