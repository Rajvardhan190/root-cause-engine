package com.rootcause.server.alerts;

import com.rootcause.server.alerts.AlertPlanner.Candidate;
import com.rootcause.server.alerts.AlertPlanner.Group;
import org.junit.jupiter.api.Test;

import java.net.URI;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.fail;

/** 1000 random inputs for each alert rule. */
class AlertsFuzzTest {

    private static final int RUNS = 1000;
    private static final Instant T0 = Instant.parse("2026-10-23T10:00:00Z");

    @Test
    void groupingAlwaysAccountsForEveryIncidentExactlyOnce() {
        Random r = new Random(1L);
        for (int i = 0; i < RUNS; i++) {
            List<Candidate> candidates = new ArrayList<>();
            int n = r.nextInt(9);
            for (int k = 0; k < n; k++) {
                String service = "s" + r.nextInt(5);
                String cause = r.nextInt(3) == 0 ? null : "s" + r.nextInt(5);
                candidates.add(new Candidate("INC-" + k, service, T0.plusSeconds(r.nextInt(300)), cause));
            }
            List<Group> groups = AlertPlanner.group(candidates);

            Set<String> seen = new HashSet<>();
            Set<String> keys = new HashSet<>();
            Instant previous = Instant.MIN;
            for (Group g : groups) {
                assertTrue(seen.add(g.primary().incidentId()), "run " + i);
                for (Candidate c : g.covered()) {
                    assertTrue(seen.add(c.incidentId()), "run " + i);
                    assertEquals(g.primary().key(), c.key(), "a group shares one cause");
                }
                assertTrue(keys.add(g.primary().key()), "one alert per cause: run " + i);
                assertFalse(g.primary().startedAt().isBefore(previous), "groups in time order");
                previous = g.primary().startedAt();
                // The cause's own incident is the one alerted about, when it is in the group.
                boolean causeOwnIncident = g.covered().stream().anyMatch(c -> c.serviceId().equals(c.key()));
                assertFalse(causeOwnIncident && !g.primary().serviceId().equals(g.primary().key()), "run " + i);
            }
            assertEquals(candidates.size(), seen.size(), "nobody is forgotten: run " + i);
        }
    }

    @Test
    void onlyTheRealProvidersAddressesAreEverAccepted() {
        Random r = new Random(2L);
        String[] prefixes = {"https://discord.com/api/webhooks/", "https://discordapp.com/api/v10/webhooks/",
                "https://hooks.slack.com/services/", "https://evil.com/api/webhooks/", "http://discord.com/api/webhooks/",
                "https://discord.com.evil.com/api/webhooks/", "https://hooks.slack.com@evil.com/services/",
                "https://127.0.0.1/api/webhooks/", ""};
        String chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-/.@:?#";
        int accepted = 0;
        for (int i = 0; i < RUNS * 3; i++) {
            StringBuilder tail = new StringBuilder();
            if (r.nextBoolean()) {
                tail.append(r.nextBoolean() ? "T0123ABCD/B0456EFGH/" : "123456789012345678/");
            }
            int len = r.nextInt(50);
            for (int k = 0; k < len; k++) {
                tail.append(chars.charAt(r.nextInt(chars.length())));
            }
            String url = prefixes[r.nextInt(prefixes.length)] + tail;
            for (String kind : List.of("discord", "slack")) {
                ChannelValidator.Validated v;
                try {
                    v = ChannelValidator.validate(kind, url, null, null, null);
                } catch (IllegalArgumentException e) {
                    continue;
                } catch (RuntimeException e) {
                    fail("unexpected " + e + " for " + url);
                    return;
                }
                accepted++;
                String host = URI.create(v.target()).getHost();
                assertTrue(Set.of("discord.com", "discordapp.com", "ptb.discord.com", "canary.discord.com",
                        "ptb.discordapp.com", "canary.discordapp.com", "hooks.slack.com").contains(host), "accepted " + url);
                assertTrue(v.target().startsWith("https://"));
                assertFalse(v.hint().contains(v.target()), "the hint never shows the full secret");
            }
        }
        assertTrue(accepted > 0, "valid links do get through");
    }

    @Test
    void secretsAlwaysComeBackExactlyAndNeverAppearInTheStoredForm() {
        Random r = new Random(4L);
        SecretBox box = new SecretBox("fuzz-secret");
        for (int i = 0; i < RUNS; i++) {
            StringBuilder plain = new StringBuilder();
            int len = 1 + r.nextInt(120);
            for (int k = 0; k < len; k++) {
                plain.appendCodePoint(r.nextInt(5) == 0 ? 0x1F600 + r.nextInt(50) : 32 + r.nextInt(500));
            }
            String p = plain.toString();
            String stored = box.encrypt(p);
            assertEquals(p, box.decrypt(stored));
            assertNotEquals(stored, box.encrypt(p), "the same secret encrypts differently each time");
            if (p.length() >= 6) {
                assertFalse(stored.contains(p), "stored form leaks the secret");
            }
        }
    }

    @Test
    void certificateWarningsNeverSkipAStage() {
        Random r = new Random(6L);
        for (int i = 0; i < RUNS; i++) {
            long a = r.nextInt(400) - 30;
            long b = a - r.nextInt(30);
            Integer sa = CertificateWatcher.stage(a);
            Integer sb = CertificateWatcher.stage(b);
            int ra = sa == null ? 99 : sa;
            int rb = sb == null ? 99 : sb;
            assertTrue(rb <= ra, "fewer days left never means a milder stage: " + a + "->" + b);
        }
    }

    @Test
    void alertTextIsShortenedSafely() {
        Random r = new Random(8L);
        for (int i = 0; i < RUNS; i++) {
            StringBuilder s = new StringBuilder();
            int len = r.nextInt(3000);
            for (int k = 0; k < len; k++) {
                s.appendCodePoint(r.nextInt(8) == 0 ? 0x1F600 : 'a' + r.nextInt(26));
            }
            int max = 10 + r.nextInt(2000);
            String out = AlertMessages.truncate(s.toString(), max);
            assertTrue(out.length() <= max, "too long");
            assertFalse(!out.isEmpty() && Character.isHighSurrogate(out.charAt(out.length() - 1)),
                    "never cuts an emoji in half");
        }
    }
}
