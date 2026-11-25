package com.rootcause.server.auth;

import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Slows down password guessing without letting a stranger lock you out.
 *
 *  - Wrong passwords are counted per account AND address together: 8 in 15
 *    minutes blocks that address for that account only. Someone hammering
 *    your email from their computer doesn't block you on yours.
 *  - Per address: 40 wrong attempts in 15 minutes over any accounts (one
 *    computer trying many accounts).
 *  - Per account from everywhere: 100 in 15 minutes, which only a large,
 *    spread-out attack reaches.
 *  - Emails we send (password reset and confirmation codes) have their own
 *    limits: 3 per account and 20 per address per hour. They no longer count
 *    as wrong passwords, so requesting codes can't lock anyone out.
 *  - Sign-ups: 10 per address and 100 in total per 15 minutes.
 *  - Live demo sign-ins (no password): 30 per address and 600 in total per
 *    15 minutes, so nobody can flood the server with demo sessions.
 *
 * Kept in memory (a restart clears it, which is fine for its purpose); old
 * entries are cleaned up so it can't grow without bound.
 */
@Component
public class LoginThrottle {

    static final int MAX_PER_ACCOUNT_AND_ADDRESS = 8;
    static final int MAX_PER_ADDRESS = 40;
    static final int MAX_PER_ACCOUNT = 100;
    static final Duration WINDOW = Duration.ofMinutes(15);

    static final int MAX_EMAILS_PER_ACCOUNT = 3;
    static final int MAX_EMAILS_PER_ADDRESS = 20;
    static final Duration EMAIL_WINDOW = Duration.ofHours(1);

    /** New accounts allowed per network address, and in total, per window (stops mass sign-ups). */
    static final int MAX_SIGNUPS_PER_ADDRESS = 10;
    static final int MAX_SIGNUPS_TOTAL = 100;

    /** Live demo sign-ins allowed per network address, and in total, per window. */
    public static final int MAX_DEMOS_PER_ADDRESS = 30;
    static final int MAX_DEMOS_TOTAL = 600;

    private final Map<String, Deque<Instant>> events = new ConcurrentHashMap<>();
    private final AtomicInteger writes = new AtomicInteger();
    private final Clock clock;

    public LoginThrottle() {
        this(Clock.systemUTC());
    }

    LoginThrottle(Clock clock) {
        this.clock = clock;
    }

    // ---- wrong passwords / codes ----

    /** Throws when this address may not try this account right now; otherwise does nothing. */
    public void check(String accountKey, String addressKey) {
        long wait = Math.max(waitSeconds(pair(accountKey, addressKey), MAX_PER_ACCOUNT_AND_ADDRESS, WINDOW),
                Math.max(waitSeconds("addr:" + addressKey, MAX_PER_ADDRESS, WINDOW),
                        waitSeconds("acct:" + accountKey, MAX_PER_ACCOUNT, WINDOW)));
        refuseIf(wait, "Too many wrong attempts. Please wait ");
    }

    public void failed(String accountKey, String addressKey) {
        record(pair(accountKey, addressKey), MAX_PER_ACCOUNT_AND_ADDRESS);
        record("addr:" + addressKey, MAX_PER_ADDRESS);
        record("acct:" + accountKey, MAX_PER_ACCOUNT);
    }

    /** A correct password clears the account's counts (not the address's). */
    public void succeeded(String accountKey) {
        events.remove("acct:" + accountKey);
        events.keySet().removeIf(k -> k.startsWith("pair:" + accountKey + "|"));
    }

    // ---- emails we send (reset codes, confirmation codes) ----

    /** Throws when another email to this account (or from this address) would be too many. */
    public void checkEmail(String accountKey, String addressKey) {
        long wait = Math.max(waitSeconds("mail:" + accountKey, MAX_EMAILS_PER_ACCOUNT, EMAIL_WINDOW),
                waitSeconds("mailaddr:" + addressKey, MAX_EMAILS_PER_ADDRESS, EMAIL_WINDOW));
        refuseIf(wait, "We've just sent you a code. To ask for another, please wait ");
    }

    public void emailSent(String accountKey, String addressKey) {
        record("mail:" + accountKey, MAX_EMAILS_PER_ACCOUNT);
        record("mailaddr:" + addressKey, MAX_EMAILS_PER_ADDRESS);
    }

    // ---- sign-ups ----

    public void checkSignup(String addressKey) {
        long wait = Math.max(waitSeconds("signup:" + addressKey, MAX_SIGNUPS_PER_ADDRESS, WINDOW),
                waitSeconds("signup:*", MAX_SIGNUPS_TOTAL, WINDOW));
        refuseIf(wait, "Too many new accounts right now. Please wait ");
    }

    public void signedUp(String addressKey) {
        record("signup:" + addressKey, MAX_SIGNUPS_PER_ADDRESS);
        record("signup:*", MAX_SIGNUPS_TOTAL);
    }

    // ---- live demo sign-ins ----

    /** Throws when this address (or everyone together) has opened too many demo sessions lately. */
    public void checkDemo(String addressKey) {
        long wait = Math.max(waitSeconds("demo:" + addressKey, MAX_DEMOS_PER_ADDRESS, WINDOW),
                waitSeconds("demo:*", MAX_DEMOS_TOTAL, WINDOW));
        refuseIf(wait, "The live demo has been opened too many times. Please wait ");
    }

    public void demoOpened(String addressKey) {
        record("demo:" + addressKey, MAX_DEMOS_PER_ADDRESS);
        record("demo:*", MAX_DEMOS_TOTAL);
    }

    // ------------------------------------------------------------------

    private static String pair(String accountKey, String addressKey) {
        return "pair:" + accountKey + "|" + addressKey;
    }

    private static void refuseIf(long waitSeconds, String message) {
        if (waitSeconds > 0) {
            long minutes = Math.max(1, (waitSeconds + 59) / 60);
            throw new TooManyAttemptsException(message + minutes + (minutes == 1 ? " minute" : " minutes")
                    + " and try again.");
        }
    }

    private void record(String key, int keep) {
        Deque<Instant> q = events.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (q) {
            q.addLast(clock.instant());
            while (q.size() > keep) {
                q.removeFirst();
            }
        }
        if (writes.incrementAndGet() % 1000 == 0) {
            cleanUp();
        }
    }

    /** Drops entries whose newest event is older than the longest window. */
    private void cleanUp() {
        Instant cutoff = clock.instant().minus(EMAIL_WINDOW);
        events.entrySet().removeIf(e -> {
            synchronized (e.getValue()) {
                return e.getValue().isEmpty() || e.getValue().peekLast().isBefore(cutoff);
            }
        });
    }

    private long waitSeconds(String key, int max, Duration window) {
        Deque<Instant> q = events.get(key);
        if (q == null) {
            return 0;
        }
        Instant cutoff = clock.instant().minus(window);
        synchronized (q) {
            while (!q.isEmpty() && q.peekFirst().isBefore(cutoff)) {
                q.removeFirst();
            }
            if (q.size() < max) {
                return 0;
            }
            // Free again when the oldest counted event leaves the window.
            Instant oldest = q.toArray(new Instant[0])[q.size() - max];
            return Math.max(1, Duration.between(clock.instant(), oldest.plus(window)).getSeconds());
        }
    }

    /** Too many attempts; the message says how long to wait. */
    public static class TooManyAttemptsException extends RuntimeException {
        public TooManyAttemptsException(String message) {
            super(message);
        }
    }
}
