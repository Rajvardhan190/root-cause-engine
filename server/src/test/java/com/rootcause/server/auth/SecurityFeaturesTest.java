package com.rootcause.server.auth;

import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** The building blocks of account security, without a server. */
class SecurityFeaturesTest {

    // RFC 6238 test secret "12345678901234567890" (ASCII) in Base32.
    private static final String RFC_SECRET = Totp.base32("12345678901234567890".getBytes(StandardCharsets.US_ASCII));

    @Test
    void codesMatchTheOfficialRfcTestVectors() {
        assertEquals("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", RFC_SECRET);
        // RFC 6238 appendix B (SHA-1), last 6 of the 8 digits.
        assertEquals("287082", Totp.codeAt(RFC_SECRET, Totp.stepAt(59)));
        assertEquals("081804", Totp.codeAt(RFC_SECRET, Totp.stepAt(1111111109)));
        assertEquals("050471", Totp.codeAt(RFC_SECRET, Totp.stepAt(1111111111)));
        assertEquals("005924", Totp.codeAt(RFC_SECRET, Totp.stepAt(1234567890)));
        assertEquals("279037", Totp.codeAt(RFC_SECRET, Totp.stepAt(2000000000)));
    }

    @Test
    void aCodeWorksBrieflyAndOnlyOnce() {
        long now = 1_800_000_000L;
        String code = Totp.codeAt(RFC_SECRET, Totp.stepAt(now));
        long step = Totp.matchingStep(RFC_SECRET, code, now, 0);
        assertEquals(Totp.stepAt(now), step);
        assertEquals(-1, Totp.matchingStep(RFC_SECRET, code, now, step), "the same code can't be used twice");
        assertEquals(step, Totp.matchingStep(RFC_SECRET, code, now + 30, 0), "a slightly slow phone is fine");
        assertEquals(-1, Totp.matchingStep(RFC_SECRET, code, now + 120, 0), "an old code expires");
        assertEquals(-1, Totp.matchingStep(RFC_SECRET, "12345", now, 0));
        assertEquals(-1, Totp.matchingStep(RFC_SECRET, "abcdef", now, 0));
        assertEquals(step, Totp.matchingStep(RFC_SECRET, code.substring(0, 3) + " " + code.substring(3), now, 0),
                "spaces typed in the middle are ignored");
    }

    @Test
    void secretsRoundTripAndTheQrLinkIsWellFormed() {
        String secret = Totp.newSecret();
        assertEquals(32, secret.length());
        assertEquals(20, Totp.base32Decode(secret).length);
        String url = Totp.otpauthUrl(secret, "a.b+c@example.com", "Root-Cause Engine");
        assertTrue(url.startsWith("otpauth://totp/Root-Cause%20Engine%3Aa.b%2Bc%40example.com?secret=" + secret), url);
        assertTrue(url.contains("&issuer=Root-Cause%20Engine"));
    }

    @Test
    void weakPasswordsAreRefusedWithAReason() {
        PasswordPolicy p = new PasswordPolicy(false, prefix -> "");
        assertNotNull(p.problem("short", "x@y.z"));
        assertNotNull(p.problem("password123", "x@y.z"));
        assertNotNull(p.problem("P@SSW0RD", "x@y.z"));
        assertNotNull(p.problem("aaaaaaaaaa", "x@y.z"));
        assertNotNull(p.problem("jordanlee-2026", "jordanlee@example.com"), "contains the email name");
        assertNotNull(p.problem("x".repeat(65), "x@y.z"));
        assertNull(p.problem("blue-kettle-orbit-7", "x@y.z"));
    }

    @Test
    void theLeakCheckSendsOnlyFiveCharactersAndRecognisesAMatch() throws Exception {
        // SHA-1 of "hunter2-river" -- computed here so the test needs no internet.
        String hash = java.util.HexFormat.of().withUpperCase().formatHex(
                java.security.MessageDigest.getInstance("SHA-1").digest("hunter2-river".getBytes(StandardCharsets.UTF_8)));
        AtomicReference<String> sent = new AtomicReference<>();
        PasswordPolicy leaked = new PasswordPolicy(true, prefix -> {
            sent.set(prefix);
            return "0018A45C4D1DEF81644B54AB7F969B88D65:0\r\n" + hash.substring(5) + ":42\r\n";
        });
        String problem = leaked.problem("hunter2-river", "x@y.z");
        assertEquals(hash.substring(0, 5), sent.get(), "only the first 5 characters of the fingerprint are sent");
        assertNotNull(problem);
        assertTrue(problem.contains("42 times"), problem);

        PasswordPolicy clean = new PasswordPolicy(true, prefix -> "0018A45C4D1DEF81644B54AB7F969B88D65:3\r\n");
        assertNull(clean.problem("hunter2-river", "x@y.z"));

        PasswordPolicy offline = new PasswordPolicy(true, prefix -> {
            throw new java.io.IOException("no internet");
        });
        assertNull(offline.problem("hunter2-river", "x@y.z"), "never blocks when the service can't be reached");
    }
}
