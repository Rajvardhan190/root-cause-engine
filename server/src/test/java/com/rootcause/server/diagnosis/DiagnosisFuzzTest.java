package com.rootcause.server.diagnosis;

import com.rootcause.server.diagnosis.DiagnosisEngine.IncidentRef;
import com.rootcause.server.diagnosis.DiagnosisEngine.Link;
import com.rootcause.server.diagnosis.DiagnosisEngine.Node;
import com.rootcause.server.diagnosis.Outages.CheckPoint;
import com.rootcause.server.diagnosis.Outages.Outage;
import com.rootcause.server.incidents.IncidentEntity;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.fail;

/**
 * Throws 1000 random situations at the cause finder (random chains, including
 * loops left over in old data, random histories, unconnected and paused parts,
 * machine readings) and checks the rules that must ALWAYS hold. Seeded, so a
 * failure can be reproduced exactly.
 */
class DiagnosisFuzzTest {

    private static final int RUNS = 1000;
    private static final Instant T0 = Instant.parse("2026-10-17T14:00:00Z");
    private static final String[] ROLES = {"frontend", "app", "backend", "server", "database", null};

    record Scenario(IncidentRef incident, List<Node> nodes, List<Link> links, Instant now) {
    }

    static Scenario randomScenario(Random r) {
        int n = 1 + r.nextInt(8);
        List<Node> nodes = new ArrayList<>();
        int maxChecks = 0;
        for (int i = 0; i < n; i++) {
            List<CheckPoint> checks = new ArrayList<>();
            int len = r.nextInt(5) == 0 ? 0 : 1 + r.nextInt(80);
            boolean up = r.nextBoolean();
            for (int k = 0; k < len; k++) {
                if (r.nextInt(6) == 0) {
                    up = !up; // failures come in runs, like real outages
                }
                checks.add(new CheckPoint(T0.plusSeconds(15L * k + r.nextInt(3)), up, up ? 20 + r.nextInt(3000) : 0));
            }
            maxChecks = Math.max(maxChecks, len);
            nodes.add(new Node("s" + i, "Part " + i, ROLES[r.nextInt(ROLES.length)],
                    r.nextInt(7) != 0, r.nextInt(5) == 0, r.nextInt(10) == 0,
                    r.nextInt(4) == 0 ? r.nextDouble() * 100 : 0, checks,
                    r.nextInt(3) == 0 ? r.nextDouble() * 100 : null,
                    r.nextInt(3) == 0 ? r.nextDouble() * 100 : null));
        }
        List<Link> links = new ArrayList<>();
        for (int a = 0; a < n; a++) {
            for (int b = 0; b < n; b++) {
                // Mostly "downward" links (a real chain); sometimes a backward one, which can make a loop.
                if (a != b && r.nextInt(a < b ? 3 : 12) == 0) {
                    links.add(new Link("s" + a, "s" + b));
                }
            }
        }
        if (r.nextInt(10) == 0) {
            links.add(new Link("s" + r.nextInt(n), "s-missing")); // a link to a part that no longer exists
        }
        String incidentService = r.nextInt(20) == 0 ? "s-gone" : "s" + r.nextInt(n);
        Instant start = T0.plusSeconds(15L * r.nextInt(Math.max(1, maxChecks)));
        Instant end = r.nextBoolean() ? null : start.plusSeconds(15L * (1 + r.nextInt(40)));
        Instant now = T0.plusSeconds(15L * maxChecks + r.nextInt(600));
        return new Scenario(new IncidentRef("INC-1", incidentService, start, end), nodes, links, now);
    }

    static Diagnosis run(Scenario s) {
        return DiagnosisEngine.diagnose(s.incident(), s.nodes(), s.links(), s.now(), ZoneId.of("UTC"));
    }

    @Test
    void theCauseFinderKeepsItsPromisesInAThousandRandomSituations() {
        Random r = new Random(20261023L);
        Set<String> statesSeen = new HashSet<>();
        for (int i = 0; i < RUNS; i++) {
            Scenario s = randomScenario(r);
            String where = "run " + i + ": " + s;
            Diagnosis d;
            try {
                d = run(s);
            } catch (RuntimeException e) {
                fail("crashed on " + where, e);
                return;
            }
            statesSeen.add(d.state());
            assertTrue(List.of("found", "limited", "unclear").contains(d.state()), where);
            assertFalse(d.headline() == null || d.headline().isBlank(), where);
            assertFalse(d.summary() == null || d.summary().isBlank(), where);
            assertEquals(d, run(s), "same input must give the same answer: " + where);

            if (d.state().equals("unclear")) {
                assertTrue(d.causes().isEmpty(), where);
                continue;
            }
            assertFalse(d.causes().isEmpty(), "a found/limited answer must name a cause: " + where);

            Set<String> causeIds = new HashSet<>();
            int previous = Integer.MAX_VALUE;
            for (Diagnosis.Cause c : d.causes()) {
                assertTrue(c.confidencePct() >= 10 && c.confidencePct() <= 95, where);
                String expected = c.confidencePct() >= 75 ? "high" : c.confidencePct() >= 50 ? "medium" : "low";
                assertEquals(expected, c.confidence(), where);
                assertTrue(c.confidencePct() <= previous, "causes are sorted by confidence: " + where);
                previous = c.confidencePct();
                assertFalse(c.reasoning().isEmpty(), where);
                assertFalse(c.suggestions().isEmpty(), where);
                assertTrue(causeIds.add(c.serviceId()), "a cause is listed once: " + where);
            }
            Set<String> affectedIds = new HashSet<>();
            for (Diagnosis.Affected a : d.affected()) {
                assertFalse(causeIds.contains(a.serviceId()), "a part is a cause or affected, not both: " + where);
                assertTrue(affectedIds.add(a.serviceId()), where);
            }
            String incidentService = s.incident().serviceId();
            assertTrue(causeIds.contains(incidentService) || affectedIds.contains(incidentService),
                    "the incident's own part is always explained: " + where);
            for (int k = 1; k < d.timeline().size(); k++) {
                assertTrue(d.timeline().get(k - 1).at().compareTo(d.timeline().get(k).at()) <= 0,
                        "timeline in order: " + where);
            }

            // The incident report built from any answer must also never fail.
            IncidentEntity incident = IncidentEntity.blank();
            incident.setId("INC-1");
            incident.setTitle("Part is down\nwith | odd text");
            incident.setServiceName("Part");
            incident.setSeverity("critical");
            incident.setStartedAt("x");
            incident.setStartedAtIso(s.incident().start().toString());
            incident.setDescription("Down | really\r\nbad");
            String md = assertDoesNotThrow(() -> PostmortemWriter.write(incident, d, List.of(), s.now(), ZoneId.of("UTC")));
            for (String line : md.split("\n")) {
                if (line.matches("^\\| [A-Z].*")) {
                    assertEquals(3, line.chars().filter(ch -> ch == '|').count(), "table rows stay intact: " + line);
                }
            }
        }
        assertTrue(statesSeen.containsAll(List.of("found", "limited", "unclear")), "the generator covers every outcome");
    }

    @Test
    void outageDetectionMatchesASimpleCountOnAThousandHistories() {
        Random r = new Random(7L);
        for (int i = 0; i < RUNS; i++) {
            List<CheckPoint> history = new ArrayList<>();
            int len = r.nextInt(60);
            for (int k = 0; k < len; k++) {
                history.add(new CheckPoint(T0.plusSeconds(15L * k), r.nextInt(3) != 0, 10));
            }
            int min = 1 + r.nextInt(3);
            List<Outage> found = Outages.find(history, min);

            // Reference: count runs of failures of at least `min`.
            List<int[]> runs = new ArrayList<>();
            int k = 0;
            while (k < len) {
                if (!history.get(k).up()) {
                    int startIdx = k;
                    while (k < len && !history.get(k).up()) {
                        k++;
                    }
                    if (k - startIdx >= min) {
                        runs.add(new int[]{startIdx, k});
                    }
                } else {
                    k++;
                }
            }
            assertEquals(runs.size(), found.size(), "run " + i);
            for (int j = 0; j < runs.size(); j++) {
                Outage o = found.get(j);
                assertEquals(history.get(runs.get(j)[0]).at(), o.start());
                assertEquals(runs.get(j)[1] - runs.get(j)[0], o.downChecks());
                assertEquals(runs.get(j)[1] == len ? null : history.get(runs.get(j)[1]).at(), o.end());
            }
        }
    }
}
