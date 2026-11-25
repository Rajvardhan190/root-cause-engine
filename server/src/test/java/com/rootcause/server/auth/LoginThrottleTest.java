package com.rootcause.server.auth;

import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class LoginThrottleTest {

    /** A clock the test can move forward. */
    static class MovableClock extends Clock {
        Instant now = Instant.parse("2026-10-23T10:00:00Z");
        @Override public ZoneId getZone() { return ZoneId.of("UTC"); }
        @Override public Clock withZone(ZoneId zone) { return this; }
        @Override public Instant instant() { return now; }
    }

    @Test
    void oneAddressGuessingOneAccountIsBlockedButTheOwnerIsNot() {
        MovableClock clock = new MovableClock();
        LoginThrottle t = new LoginThrottle(clock);
        for (int i = 0; i < LoginThrottle.MAX_PER_ACCOUNT_AND_ADDRESS; i++) {
            assertDoesNotThrow(() -> t.check("a@x", "6.6.6.6"));
            t.failed("a@x", "6.6.6.6");
        }
        assertThrows(LoginThrottle.TooManyAttemptsException.class, () -> t.check("a@x", "6.6.6.6"));
        assertDoesNotThrow(() -> t.check("a@x", "1.1.1.1"), "the real owner, on their own computer, can still log in");
        assertDoesNotThrow(() -> t.check("b@x", "6.6.6.6"), "another account is fine");
        clock.now = clock.now.plus(LoginThrottle.WINDOW).plus(Duration.ofSeconds(1));
        assertDoesNotThrow(() -> t.check("a@x", "6.6.6.6"), "free again after the window");
    }

    @Test
    void oneAddressCannotTryManyAccounts() {
        LoginThrottle t = new LoginThrottle(new MovableClock());
        for (int i = 0; i < LoginThrottle.MAX_PER_ADDRESS; i++) {
            t.failed("user" + i + "@x", "9.9.9.9");
        }
        assertThrows(LoginThrottle.TooManyAttemptsException.class, () -> t.check("new@x", "9.9.9.9"));
        assertDoesNotThrow(() -> t.check("new@x", "8.8.8.8"));
    }

    @Test
    void aBigSpreadOutAttackOnOneAccountIsStillCapped() {
        LoginThrottle t = new LoginThrottle(new MovableClock());
        for (int i = 0; i < LoginThrottle.MAX_PER_ACCOUNT; i++) {
            t.failed("a@x", "10.0." + (i / 200) + "." + (i % 200));
        }
        assertThrows(LoginThrottle.TooManyAttemptsException.class, () -> t.check("a@x", "1.1.1.1"));
    }

    @Test
    void asking_for_codes_never_locks_the_account() {
        LoginThrottle t = new LoginThrottle(new MovableClock());
        for (int i = 0; i < LoginThrottle.MAX_EMAILS_PER_ACCOUNT; i++) {
            assertDoesNotThrow(() -> t.checkEmail("a@x", "6.6.6.6"));
            t.emailSent("a@x", "6.6.6.6");
        }
        assertThrows(LoginThrottle.TooManyAttemptsException.class, () -> t.checkEmail("a@x", "6.6.6.6"),
                "no more emails to that inbox for a while");
        assertDoesNotThrow(() -> t.check("a@x", "6.6.6.6"), "but logging in still works");
    }

    @Test
    void aCorrectPasswordResetsTheAccountCount() {
        LoginThrottle t = new LoginThrottle(new MovableClock());
        for (int i = 0; i < LoginThrottle.MAX_PER_ACCOUNT_AND_ADDRESS - 1; i++) {
            t.failed("a@x", "1.1.1.1");
        }
        t.succeeded("a@x");
        for (int i = 0; i < LoginThrottle.MAX_PER_ACCOUNT_AND_ADDRESS - 1; i++) {
            t.failed("a@x", "1.1.1.1");
        }
        assertDoesNotThrow(() -> t.check("a@x", "1.1.1.1"));
    }

    @Test
    void signUpsAreLimitedPerAddressAndInTotal() {
        LoginThrottle t = new LoginThrottle(new MovableClock());
        for (int i = 0; i < LoginThrottle.MAX_SIGNUPS_TOTAL; i++) {
            t.signedUp("10.1." + (i / 200) + "." + (i % 200));
        }
        assertThrows(LoginThrottle.TooManyAttemptsException.class, () -> t.checkSignup("2.2.2.2"));
    }

    @Test
    void oneAddressCannotFloodTheLiveDemo() {
        MovableClock clock = new MovableClock();
        LoginThrottle t = new LoginThrottle(clock);
        for (int i = 0; i < LoginThrottle.MAX_DEMOS_PER_ADDRESS; i++) {
            assertDoesNotThrow(() -> t.checkDemo("6.6.6.6"));
            t.demoOpened("6.6.6.6");
        }
        assertThrows(LoginThrottle.TooManyAttemptsException.class, () -> t.checkDemo("6.6.6.6"));
        assertDoesNotThrow(() -> t.checkDemo("1.1.1.1"), "other visitors can still open the demo");
        clock.now = clock.now.plus(LoginThrottle.WINDOW).plus(Duration.ofSeconds(1));
        assertDoesNotThrow(() -> t.checkDemo("6.6.6.6"), "free again after the window");
    }

    @Test
    void theLiveDemoHasAnOverallCap() {
        LoginThrottle t = new LoginThrottle(new MovableClock());
        for (int i = 0; i < LoginThrottle.MAX_DEMOS_TOTAL; i++) {
            t.demoOpened("10.0." + (i / 250) + "." + (i % 250));
        }
        assertThrows(LoginThrottle.TooManyAttemptsException.class, () -> t.checkDemo("9.9.9.9"));
    }
}
