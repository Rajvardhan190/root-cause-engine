package com.rootcause.server.catalog;

import org.junit.jupiter.api.Test;

import java.net.URI;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.fail;

/** 1000 random inputs for each rule in the catalog package, checked against a simple reference or an invariant. */
class CatalogFuzzTest {

    private static final int RUNS = 1000;
    private static final String ALPHABET =
            "abcxyz019 .:/-_@?#%[]!$&'()*+,;=~\\\"<>{}|^`\t\nÄéĞıİ漢😀\u0000‮";

    static String randomText(Random r, int max) {
        int len = r.nextInt(max + 1);
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < len; i++) {
            sb.appendCodePoint(ALPHABET.codePointAt(ALPHABET.offsetByCodePoints(0, r.nextInt(ALPHABET.codePointCount(0, ALPHABET.length())))));
        }
        return sb.toString();
    }

    /** Plausible-looking addresses, with random damage. */
    static String randomAddress(Random r) {
        String[] hosts = {"example.com", "localhost", "127.0.0.1", "[::1]", "my-site.co.uk", "a", "169.254.169.254",
                "xn--bcher-kva.example", "user:pw@host.com", "", "exa mple.com", "ex_ample.com"};
        String[] schemes = {"", "http://", "https://", "HTTPS://", "ftp://", "javascript:", "tcp://", "//", "file:///"};
        String[] tails = {"", ":80", ":0", ":65535", ":65536", ":-1", ":abc", "/health", "/a b", "?q=1#x", "/%zz", ":8080/x"};
        String s = schemes[r.nextInt(schemes.length)] + hosts[r.nextInt(hosts.length)] + tails[r.nextInt(tails.length)];
        if (r.nextInt(4) == 0) {
            s = " " + s + randomText(r, 3) + " ";
        }
        return r.nextInt(30) == 0 ? randomText(r, 20) : s;
    }

    @Test
    void addressCleaningOnlyEverReturnsUsableAddressesOrAFriendlyError() {
        Random r = new Random(11L);
        int accepted = 0;
        for (int i = 0; i < RUNS * 3; i++) {
            String raw = randomAddress(r);
            for (String type : List.of("HTTP", "TCP")) {
                String out;
                try {
                    out = MonitorTarget.normalizeTarget(type, raw);
                } catch (IllegalArgumentException expected) {
                    assertNotNull(expected.getMessage());
                    assertFalse(expected.getMessage().isBlank());
                    continue;
                } catch (RuntimeException e) {
                    fail("unexpected " + e + " for " + type + " '" + raw + "'");
                    return;
                }
                accepted++;
                URI uri = URI.create(out);
                assertNotNull(uri.getHost(), "host missing in " + out + " from '" + raw + "'");
                assertTrue(out.length() <= MonitorTarget.MAX_LENGTH, "too long: " + out.length());
                if (type.equals("HTTP")) {
                    assertTrue(out.startsWith("http://") || out.startsWith("https://"), out + " from '" + raw + "'");
                    assertTrue(uri.getPort() == -1 || (uri.getPort() >= 1 && uri.getPort() <= 65535),
                            "bad port in " + out + " from '" + raw + "'");
                } else {
                    assertTrue(out.matches("^tcp://.+:\\d{1,5}$"), out);
                    assertTrue(uri.getPort() >= 1 && uri.getPort() <= 65535);
                }
                assertFalse(out.chars().anyMatch(Character::isISOControl), "control characters in " + out);
                // Cleaning twice changes nothing.
                assertEquals(out, MonitorTarget.normalizeTarget(type, out), "not stable: " + out);
            }
        }
        assertTrue(accepted > 300, "the generator also produces valid addresses");
    }

    @Test
    void theLoopRuleMatchesABruteForceSearchOnAThousandGraphs() {
        Random r = new Random(3L);
        for (int i = 0; i < RUNS; i++) {
            int n = 2 + r.nextInt(7);
            Map<String, List<String>> deps = new HashMap<>();
            // Build a loop-free graph the way the app does: only add a link when it is allowed.
            for (int k = 0; k < n * 2; k++) {
                String from = "s" + r.nextInt(n);
                String to = "s" + r.nextInt(n);
                boolean expected = from.equals(to) || reaches(to, from, deps);
                assertEquals(expected, LinkRules.wouldCreateCycle(from, to, deps), "run " + i + " " + from + "->" + to + " " + deps);
                if (!expected) {
                    deps.computeIfAbsent(from, x -> new ArrayList<>()).add(to);
                }
            }
            assertFalse(hasCycle(deps), "the rule keeps every graph loop-free: " + deps);
        }
    }

    private static boolean reaches(String start, String target, Map<String, List<String>> deps) {
        Deque<String> stack = new ArrayDeque<>(List.of(start));
        Set<String> seen = new HashSet<>();
        while (!stack.isEmpty()) {
            String c = stack.pop();
            if (c.equals(target)) {
                return true;
            }
            if (seen.add(c)) {
                stack.addAll(deps.getOrDefault(c, List.of()));
            }
        }
        return false;
    }

    private static boolean hasCycle(Map<String, List<String>> deps) {
        for (String node : deps.keySet()) {
            for (String next : deps.get(node)) {
                if (reaches(next, node, deps)) {
                    return true;
                }
            }
        }
        return false;
    }

    @Test
    void checkSettingsNeverAcceptSomethingOutOfRange() {
        Random r = new Random(5L);
        for (int i = 0; i < RUNS; i++) {
            Integer interval = r.nextInt(4) == 0 ? null : r.nextInt(4000) - 100;
            Integer status = r.nextInt(4) == 0 ? null : r.nextInt(800) - 100;
            String keyword = r.nextInt(4) == 0 ? null : randomText(r, 260);
            boolean tcp = r.nextBoolean();
            String problem = MonitorSettings.problem(interval, status, keyword, tcp);
            if (problem == null) {
                assertTrue(interval == null || MonitorSettings.ALLOWED_INTERVALS.contains(interval));
                assertTrue(status == null || status == 0 || (status >= 100 && status <= 599));
                assertTrue(keyword == null || keyword.trim().length() <= 200);
                if (tcp) {
                    assertTrue((status == null || status == 0) && (keyword == null || keyword.isBlank()));
                }
            }
        }
    }

    @Test
    void everyProjectShapeGetsALoopFreeChainThatOnlyUsesItsOwnParts() {
        List<String> all = List.of("frontend", "app", "backend", "server", "database");
        for (int mask = 0; mask < 32; mask++) {
            Set<String> roles = new HashSet<>();
            for (int b = 0; b < 5; b++) {
                if ((mask & (1 << b)) != 0) {
                    roles.add(all.get(b));
                }
            }
            Map<String, List<String>> deps = new HashMap<>();
            for (ProjectChain.RolePair p : ProjectChain.links(roles)) {
                assertTrue(roles.contains(p.from()) && roles.contains(p.to()), roles + " " + p);
                assertFalse(p.from().equals(p.to()));
                deps.computeIfAbsent(p.from(), x -> new ArrayList<>()).add(p.to());
            }
            assertFalse(hasCycle(deps), roles.toString());
            boolean top = roles.contains("frontend") || roles.contains("app");
            boolean below = roles.contains("backend") || roles.contains("server") || roles.contains("database");
            if (top && below) {
                assertFalse(deps.isEmpty(), "the front part is connected to something: " + roles);
            }
        }
    }

    @Test
    void readableIdsAreAlwaysSafe() {
        Random r = new Random(9L);
        for (int i = 0; i < RUNS; i++) {
            String id = ServiceFactory.slug(randomText(r, 80));
            assertTrue(id.matches("^[a-z0-9]+(-[a-z0-9]+)*$"), "'" + id + "'");
            assertTrue(id.length() <= ServiceFactory.MAX_ID_LENGTH);
        }
        assertEquals("istanbul", ServiceFactory.slug("ISTANBUL")); // not affected by the computer's language
    }

    @Test
    void reportedPercentagesAreKeptOnlyWhenTheyMakeSense() {
        Random r = new Random(13L);
        for (int i = 0; i < RUNS; i++) {
            double v = switch (r.nextInt(6)) {
                case 0 -> Double.NaN;
                case 1 -> r.nextBoolean() ? Double.POSITIVE_INFINITY : Double.NEGATIVE_INFINITY;
                default -> r.nextDouble() * 300 - 100;
            };
            Double kept = IngestController.percentOrNull(v);
            if (kept != null) {
                assertTrue(kept >= 0 && kept <= 100, "kept " + kept + " from " + v);
            } else {
                assertTrue(Double.isNaN(v) || Double.isInfinite(v) || v < 0 || v > 100, "dropped " + v);
            }
        }
    }
}
