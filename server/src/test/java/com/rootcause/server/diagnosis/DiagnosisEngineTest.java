package com.rootcause.server.diagnosis;

import com.rootcause.server.diagnosis.DiagnosisEngine.IncidentRef;
import com.rootcause.server.diagnosis.DiagnosisEngine.Link;
import com.rootcause.server.diagnosis.DiagnosisEngine.Node;
import com.rootcause.server.diagnosis.Outages.CheckPoint;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * The cause-finding rules, tested on realistic scenarios. All histories use one
 * check every 15 seconds starting at 14:00:00 UTC.
 */
class DiagnosisEngineTest {

    private static final Instant T0 = Instant.parse("2026-10-17T14:00:00Z");
    private static final ZoneId UTC = ZoneId.of("UTC");

    /** {@code up} good checks, then {@code down} failed ones, then {@code upAfter} good ones. */
    private static List<CheckPoint> history(int up, int down, int upAfter) {
        List<CheckPoint> list = new ArrayList<>();
        int i = 0;
        for (int k = 0; k < up; k++) list.add(new CheckPoint(T0.plusSeconds(15L * i++), true, 50));
        for (int k = 0; k < down; k++) list.add(new CheckPoint(T0.plusSeconds(15L * i++), false, 0));
        for (int k = 0; k < upAfter; k++) list.add(new CheckPoint(T0.plusSeconds(15L * i++), true, 50));
        return list;
    }

    private static List<CheckPoint> history(int up, int down) {
        return history(up, down, 0);
    }

    private static Node node(String id, String name, String role, List<CheckPoint> checks) {
        return new Node(id, name, role, true, false, false, 0, checks);
    }

    private static Node healthy(String id, String name, String role) {
        return node(id, name, role, history(24, 0));
    }

    private static Diagnosis run(String incidentService, Instant start, Instant end, Instant now,
                                 List<Node> nodes, List<Link> links) {
        return DiagnosisEngine.diagnose(new IncidentRef("INC-1", incidentService, start, end), nodes, links, now, UTC);
    }

    private static final List<Link> CHAIN = List.of(new Link("web", "api"), new Link("api", "db"));

    // ------------------------------------------------------------------

    @Test
    void theDatabaseIsNamedWhenItFailsFirstAndTheOthersFollow() {
        // Database fails at 14:02:00, backend at 14:02:30, website at 14:03:00.
        Diagnosis d = run("web", T0.plusSeconds(210), null, T0.plusSeconds(360),
                List.of(node("web", "Website", "frontend", history(12, 12)),
                        node("api", "Backend", "backend", history(10, 14)),
                        node("db", "Database", "database", history(8, 16))),
                CHAIN);

        assertEquals("found", d.state());
        assertEquals("Likely cause: Database", d.headline());
        assertEquals(1, d.causes().size());
        Diagnosis.Cause cause = d.causes().get(0);
        assertEquals("db", cause.serviceId());
        assertEquals("DATABASE_DOWN", cause.kind());
        assertEquals("high", cause.confidence());
        assertTrue(cause.confidencePct() >= 90, "expected a very confident answer, got " + cause.confidencePct());
        assertEquals(2, d.affected().size());
        assertEquals("Backend", d.affected().get(0).serviceName()); // failed first of the two
        assertEquals("Website", d.affected().get(1).serviceName());
        assertTrue(d.summary().contains("14:02:00"), d.summary());
        assertTrue(d.summary().contains("knock-on"), d.summary());
    }

    /** The database fails after {@code dbUp} good checks and the backend after {@code apiUp}. */
    private static Diagnosis databaseAndBackend(int dbUp, int apiUp) {
        return run("api", T0.plusSeconds(210), null, T0.plusSeconds(360),
                List.of(node("api", "Backend", "backend", history(apiUp, 24 - apiUp)),
                        node("db", "Database", "database", history(dbUp, 24 - dbUp))),
                List.of(new Link("api", "db")));
    }

    @Test
    void failedFirstIsSaidWhenTheTimesShowIt() {
        String summary = databaseAndBackend(8, 10).summary();
        assertTrue(summary.contains("Database failed first, at 14:02:00"), summary);
        assertTrue(summary.contains("started failing after it"), summary);
    }

    @Test
    void failedFirstIsNotSaidWhenEverythingFailedTogether() {
        Diagnosis d = databaseAndBackend(10, 10);
        assertEquals("Likely cause: Database", d.headline());
        assertFalse(d.summary().contains("failed first"), d.summary());
        assertFalse(d.summary().contains("after it"), d.summary());
        assertTrue(d.summary().contains("at about the same time"), d.summary());
        assertTrue(d.summary().contains("knock-on"), d.summary());
    }

    @Test
    void failedFirstIsNotSaidWhenAnAffectedPartFailedEarlier() {
        Diagnosis d = databaseAndBackend(14, 8); // the backend failed 90 seconds before the database
        assertEquals("Likely cause: Database", d.headline());
        assertFalse(d.summary().contains("failed first"), d.summary());
        assertTrue(d.summary().contains("started failing before Database"), d.summary());
        List<String> reasoning = d.causes().get(0).reasoning();
        assertTrue(reasoning.stream().anyMatch(r -> r.contains("earlier, which is BEFORE Database")), reasoning.toString());
        assertFalse(reasoning.stream().anyMatch(r -> r.contains("at about the same time, which is BEFORE")),
                reasoning.toString());
    }

    @Test
    void theTimelineListsEveryFailureInOrder() {
        Diagnosis d = run("web", T0.plusSeconds(210), null, T0.plusSeconds(360),
                List.of(node("web", "Website", "frontend", history(12, 12)),
                        node("api", "Backend", "backend", history(10, 14)),
                        node("db", "Database", "database", history(8, 16))),
                CHAIN);

        List<String> texts = d.timeline().stream().map(Diagnosis.TimelineEntry::text).toList();
        assertEquals(List.of("Database started failing", "Backend started failing as well",
                "Website started failing as well"), texts);
    }

    @Test
    void aPartFailingWhileEverythingItDependsOnIsHealthyIsBlamedItself() {
        List<Link> links = List.of(new Link("web", "api"), new Link("api", "db"), new Link("api", "server"));
        Diagnosis d = run("api", T0.plusSeconds(210), null, T0.plusSeconds(360),
                List.of(healthy("web", "Website", "frontend"),
                        node("api", "Backend", "backend", history(10, 14)),
                        healthy("db", "Database", "database"),
                        healthy("server", "Server", "server")),
                links);

        assertEquals("Likely cause: Backend itself", d.headline());
        assertEquals("BACKEND_DOWN", d.causes().get(0).kind());
        assertEquals("high", d.causes().get(0).confidence()); // two healthy dependencies ruled out
        assertTrue(d.affected().isEmpty());
        assertTrue(d.summary().contains("inside Backend itself"), d.summary());
        assertTrue(d.causes().get(0).reasoning().stream().anyMatch(r -> r.contains("Database, which is healthy")));
    }

    @Test
    void aWebsiteFailingOnItsOwnPointsToItsHosting() {
        Diagnosis d = run("web", T0.plusSeconds(210), null, T0.plusSeconds(360),
                List.of(node("web", "Website", "frontend", history(10, 14)),
                        healthy("api", "Backend", "backend"),
                        healthy("db", "Database", "database")),
                CHAIN);

        Diagnosis.Cause cause = d.causes().get(0);
        assertEquals("web", cause.serviceId());
        assertEquals("WEBSITE_DOWN", cause.kind());
        assertEquals("medium", cause.confidence()); // only one dependency ruled out
    }

    @Test
    void aHealthyPartInTheMiddleStopsAFailureFromBeingBlamedOnTheOneBelow() {
        // Database and website both fail, but the backend between them stays healthy.
        Diagnosis d = run("web", T0.plusSeconds(210), null, T0.plusSeconds(360),
                List.of(node("web", "Website", "frontend", history(10, 14)),
                        healthy("api", "Backend", "backend"),
                        node("db", "Database", "database", history(8, 16))),
                CHAIN);

        assertEquals(1, d.causes().size());
        assertEquals("web", d.causes().get(0).serviceId(), "the website's problem is not caused by the database");
    }

    @Test
    void twoIndependentCausesAreBothListed() {
        // The website depends on both a backend and a database; both fail, then the website.
        List<Link> links = List.of(new Link("web", "api"), new Link("web", "db"));
        Diagnosis d = run("web", T0.plusSeconds(210), null, T0.plusSeconds(360),
                List.of(node("web", "Website", "frontend", history(12, 12)),
                        node("api", "Backend", "backend", history(8, 16)),
                        node("db", "Database", "database", history(9, 15))),
                links);

        assertEquals("Several things are failing at the same time", d.headline());
        assertEquals(2, d.causes().size());
        assertEquals(1, d.affected().size());
        assertEquals("Website", d.affected().get(0).serviceName());
    }

    @Test
    void failingBeforeYourDependencyLowersTheConfidence() {
        // The website failed FIRST, then the backend, then the database: the order doesn't fit the chain.
        Diagnosis d = run("web", T0.plusSeconds(210), null, T0.plusSeconds(360),
                List.of(node("web", "Website", "frontend", history(8, 16)),
                        node("api", "Backend", "backend", history(10, 14)),
                        node("db", "Database", "database", history(12, 12))),
                CHAIN);

        Diagnosis.Cause cause = d.causes().get(0);
        assertEquals("db", cause.serviceId());
        assertTrue(cause.confidencePct() < 75, "contradicting order must not be 'high': " + cause.confidencePct());
        assertTrue(cause.reasoning().stream().anyMatch(r -> r.contains("BEFORE")), cause.reasoning().toString());
    }

    @Test
    void aSmallDifferenceInStartTimesIsToleratedBecauseChecksRunOnATimer() {
        // The backend's first failed check is 15 seconds before the database's. That is within tolerance.
        Diagnosis d = run("web", T0.plusSeconds(210), null, T0.plusSeconds(360),
                List.of(node("web", "Website", "frontend", history(12, 12)),
                        node("api", "Backend", "backend", history(9, 15)),
                        node("db", "Database", "database", history(10, 14))),
                CHAIN);

        assertEquals("db", d.causes().get(0).serviceId());
        assertEquals("high", d.causes().get(0).confidence());
    }

    @Test
    void aDependencyThatIsNotConnectedCannotBeRuledOut() {
        Node db = new Node("db", "Database", "database", false, false, false, 0, List.of());
        Diagnosis d = run("api", T0.plusSeconds(210), null, T0.plusSeconds(360),
                List.of(healthy("web", "Website", "frontend"), node("api", "Backend", "backend", history(10, 14)), db),
                CHAIN);

        Diagnosis.Cause cause = d.causes().get(0);
        assertEquals("api", cause.serviceId());
        assertEquals("low", cause.confidence());
        assertEquals("limited", d.state());
        assertTrue(cause.reasoning().stream().anyMatch(r -> r.contains("can't be ruled out")));
        assertTrue(cause.suggestions().stream().anyMatch(s -> s.title().startsWith("Connect what can't be ruled out")));
    }

    @Test
    void aServiceWithNoConnectionsGetsAHonestLimitedAnswer() {
        Diagnosis d = run("web", T0.plusSeconds(210), null, T0.plusSeconds(360),
                List.of(node("web", "Website", "frontend", history(10, 14))), List.of());

        assertEquals("limited", d.state());
        assertEquals("Likely cause: Website itself", d.headline());
        assertTrue(d.summary().contains("no connections are set up"), d.summary());
        assertTrue(d.causes().get(0).confidencePct() < 55);
    }

    @Test
    void aSlowdownBeforeTheFailureIsNoticedAndAddsAdvice() {
        // 30 minutes at 20 ms, then 5 minutes at 900 ms, then the database stops.
        List<CheckPoint> checks = new ArrayList<>();
        Instant start = T0;
        int total = 120 + 20; // 120 checks (30 min) fast, then 20 (5 min) slow
        for (int i = 0; i < total; i++) {
            checks.add(new CheckPoint(start.plusSeconds(15L * i), true, i < 120 ? 20 : 900));
        }
        Instant failAt = start.plusSeconds(15L * total);
        for (int i = 0; i < 12; i++) {
            checks.add(new CheckPoint(failAt.plusSeconds(15L * i), false, 0));
        }
        Node db = node("db", "Database", "database", checks);

        Diagnosis d = run("db", failAt.plusSeconds(30), null, failAt.plusSeconds(200),
                List.of(db), List.of());

        Diagnosis.Cause cause = d.causes().get(0);
        assertTrue(cause.reasoning().stream().anyMatch(r -> r.contains("getting slower before it failed")),
                cause.reasoning().toString());
        assertTrue(cause.suggestions().stream().anyMatch(s -> s.title().equals("Relieve the pressure")));
    }

    @Test
    void aSingleDroppedCheckIsNotAnOutage() {
        List<CheckPoint> blip = new ArrayList<>(history(10, 0));
        blip.add(new CheckPoint(T0.plusSeconds(150), false, 0));
        blip.addAll(history(0, 0, 0));
        blip.add(new CheckPoint(T0.plusSeconds(165), true, 50));
        Diagnosis d = run("web", T0.plusSeconds(150), null, T0.plusSeconds(300),
                List.of(node("web", "Website", "frontend", blip)), List.of());

        assertEquals("unclear", d.state());
    }

    @Test
    void aRecoveredIncidentIsExplainedFromItsHistory() {
        // Database down 14:02:00 to 14:03:00; backend down 14:02:30 to 14:03:15.
        Diagnosis d = run("api", T0.plusSeconds(180), T0.plusSeconds(210), T0.plusSeconds(3600),
                List.of(healthy("web", "Website", "frontend"),
                        node("api", "Backend", "backend", history(10, 5, 9)),
                        node("db", "Database", "database", history(8, 4, 12))),
                CHAIN);

        assertEquals("found", d.state());
        assertEquals("db", d.causes().get(0).serviceId());
        assertTrue(d.summary().contains("It recovered at 14:03:00"), d.summary());
        assertTrue(d.timeline().stream().anyMatch(t -> t.text().equals("Database recovered")));
    }

    @Test
    void anOutageThatEndedLongBeforeTheIncidentIsNotUsed() {
        Diagnosis d = run("db", T0.plusSeconds(3 * 3600), null, T0.plusSeconds(3 * 3600 + 120),
                List.of(node("db", "Database", "database", history(8, 8, 8))), List.of());

        assertEquals("unclear", d.state());
        assertTrue(d.summary().contains("isn't enough check history"));
    }

    @Test
    void aSilentAppIsRecognisedAsSuch() {
        Node app = new Node("app", "App", "app", true, true, false, 0, history(10, 3));
        Diagnosis d = run("app", T0.plusSeconds(150), null, T0.plusSeconds(300),
                List.of(app, healthy("api", "Backend", "backend")),
                List.of(new Link("app", "api")));

        assertEquals("APP_SILENT", d.causes().get(0).kind());
    }

    @Test
    void anAppReportingManyErrorsIsRecognisedAsSuch() {
        Node app = new Node("app", "App", "app", true, true, false, 80, history(10, 1));
        Diagnosis d = run("app", T0.plusSeconds(150), null, T0.plusSeconds(300),
                List.of(app, healthy("api", "Backend", "backend")),
                List.of(new Link("app", "api")));

        assertEquals("APP_ERRORS", d.causes().get(0).kind());
        assertTrue(d.causes().get(0).reasoning().stream().anyMatch(r -> r.contains("error rate of 80%")));
    }

    @Test
    void aServerFailingFirstIsBlamedWhenTheBackendFollows() {
        List<Link> links = List.of(new Link("api", "server"));
        Diagnosis d = run("api", T0.plusSeconds(210), null, T0.plusSeconds(360),
                List.of(node("api", "Backend", "backend", history(10, 14)),
                        node("server", "Server", "server", history(8, 16))),
                links);

        assertEquals("server", d.causes().get(0).serviceId());
        assertEquals("SERVER_UNREACHABLE", d.causes().get(0).kind());
        assertEquals("Likely cause: Server", d.headline());
    }

    @Test
    void everyCauseCarriesSuggestionsAndTheStandardDisclaimers() {
        Diagnosis d = run("web", T0.plusSeconds(210), null, T0.plusSeconds(360),
                List.of(node("web", "Website", "frontend", history(12, 12)),
                        node("api", "Backend", "backend", history(10, 14)),
                        node("db", "Database", "database", history(8, 16))),
                CHAIN);

        List<Suggestion> s = d.causes().get(0).suggestions();
        assertTrue(s.stream().anyMatch(x -> x.type().equals("quick")));
        assertTrue(s.stream().anyMatch(x -> x.type().equals("proper")));
        assertTrue(d.suggestionNote().startsWith("Possible fix (not guaranteed)"));
        assertTrue(d.disclaimer().contains("not guaranteed to be correct"));
    }

    @Test
    void confidenceIsAlwaysBetweenTenAndNinetyFive() {
        Diagnosis best = run("web", T0.plusSeconds(210), null, T0.plusSeconds(360),
                List.of(node("web", "Website", "frontend", history(12, 12)),
                        node("api", "Backend", "backend", history(10, 14)),
                        node("db", "Database", "database", history(8, 16))),
                CHAIN);
        assertTrue(best.causes().get(0).confidencePct() <= 95);

        Node db = new Node("db", "Database", "database", false, false, false, 0, List.of());
        Diagnosis worst = run("api", T0.plusSeconds(210), null, T0.plusSeconds(360),
                List.of(node("api", "Backend", "backend", history(10, 14)), db), CHAIN);
        assertTrue(worst.causes().get(0).confidencePct() >= 10);
    }

    // ---- small helpers ----

    @Test
    void namesAreJoinedInPlainEnglish() {
        assertEquals("", DiagnosisEngine.joinNames(List.of()));
        assertEquals("A", DiagnosisEngine.joinNames(List.of("A")));
        assertEquals("A and B", DiagnosisEngine.joinNames(List.of("A", "B")));
        assertEquals("A, B and C", DiagnosisEngine.joinNames(List.of("A", "B", "C")));
    }

    @Test
    void durationsAreReadable() {
        assertEquals("1 second", DiagnosisEngine.readable(1));
        assertEquals("45 seconds", DiagnosisEngine.readable(45));
        assertEquals("3 minutes", DiagnosisEngine.readable(180));
        assertEquals("2 hours", DiagnosisEngine.readable(7200));
        assertFalse(DiagnosisEngine.readable(-5).startsWith("-"));
    }

    @Test
    void aMachineRunningOutOfCpuIsMentionedAndRaisesConfidence() {
        List<Link> links = List.of(new Link("api", "server"));
        Node calm = new Node("api", "Backend", "backend", true, false, false, 0, history(10, 14));
        Node busy = new Node("api", "Backend", "backend", true, false, false, 0, history(10, 14), 97.0, 40.0);
        Node fine = new Node("api", "Backend", "backend", true, false, false, 0, history(10, 14), 55.0, 40.0);

        int base = run("api", T0.plusSeconds(210), null, T0.plusSeconds(360),
                List.of(calm, healthy("server", "Server", "server")), links).causes().get(0).confidencePct();
        Diagnosis.Cause withLoad = run("api", T0.plusSeconds(210), null, T0.plusSeconds(360),
                List.of(busy, healthy("server", "Server", "server")), links).causes().get(0);
        Diagnosis.Cause normalLoad = run("api", T0.plusSeconds(210), null, T0.plusSeconds(360),
                List.of(fine, healthy("server", "Server", "server")), links).causes().get(0);

        assertTrue(withLoad.confidencePct() > base);
        assertTrue(withLoad.reasoning().stream().anyMatch(r -> r.contains("CPU at 97%")), withLoad.reasoning().toString());
        assertTrue(withLoad.suggestions().stream().anyMatch(s -> s.title().equals("Free up the machine")));
        assertEquals(base, normalLoad.confidencePct());
        assertFalse(normalLoad.reasoning().stream().anyMatch(r -> r.contains("machine behind")));
    }
}
