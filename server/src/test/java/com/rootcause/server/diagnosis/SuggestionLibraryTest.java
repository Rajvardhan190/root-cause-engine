package com.rootcause.server.diagnosis;

import com.rootcause.server.diagnosis.Outages.CheckPoint;
import com.rootcause.server.diagnosis.Outages.Outage;
import com.rootcause.server.diagnosis.SuggestionLibrary.Kind;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** The advice library, and the outage finder the engine is built on. */
class SuggestionLibraryTest {

    @Test
    void everyKindOffersAQuickFixAProperFixAndThingsToCheck() {
        for (Kind kind : Kind.values()) {
            List<Suggestion> list = SuggestionLibrary.forKind(kind);
            assertTrue(list.stream().anyMatch(s -> s.type().equals("quick")), kind + " needs a quick fix");
            assertTrue(list.stream().anyMatch(s -> s.type().equals("proper")), kind + " needs a proper fix");
            assertTrue(list.stream().anyMatch(s -> s.type().equals("check")), kind + " needs a checklist");
        }
    }

    @Test
    void everySuggestionHasATitleAndStepsInPlainEnglish() {
        List<Suggestion> all = new ArrayList<>(SuggestionLibrary.slowdown());
        for (Kind kind : Kind.values()) {
            all.addAll(SuggestionLibrary.forKind(kind));
        }
        for (Suggestion s : all) {
            assertFalse(s.title().isBlank());
            assertFalse(s.steps().isEmpty(), s.title() + " has no steps");
            for (String step : s.steps()) {
                assertFalse(step.isBlank());
            }
        }
    }

    @Test
    void noExampleCommandIsDestructive() {
        List<String> forbidden = List.of("rm ", "rm -", "drop ", "delete ", "truncate", "format ", "shutdown",
                "mkfs", "dd if", ":(){", "chmod -r", "--force", "reset --hard", "kill -9");
        List<Suggestion> all = new ArrayList<>(SuggestionLibrary.slowdown());
        for (Kind kind : Kind.values()) {
            all.addAll(SuggestionLibrary.forKind(kind));
        }
        for (Suggestion s : all) {
            for (String command : s.commands()) {
                String lower = command.toLowerCase(Locale.ROOT);
                for (String bad : forbidden) {
                    assertFalse(lower.contains(bad), "unsafe command in '" + s.title() + "': " + command);
                }
            }
        }
    }

    @Test
    void aQuickFixNeverClaimsToBePermanent() {
        for (Kind kind : Kind.values()) {
            for (Suggestion s : SuggestionLibrary.forKind(kind)) {
                if (s.type().equals("quick") && s.note() != null) {
                    String note = s.note().toLowerCase(Locale.ROOT);
                    assertFalse(note.contains("permanent") && !note.contains("not"), s.title());
                }
            }
        }
    }

    @Test
    void theConnectMissingAdviceNamesWhatIsMissing() {
        Suggestion s = SuggestionLibrary.connectMissing("Database");
        assertEquals("check", s.type());
        assertTrue(s.steps().get(0).startsWith("Database isn't connected"));
    }

    // ---- outages ----

    private static final Instant T0 = Instant.parse("2026-10-17T14:00:00Z");

    private static CheckPoint c(int secondsIn, boolean up) {
        return new CheckPoint(T0.plusSeconds(secondsIn), up, up ? 40 : 0);
    }

    @Test
    void aRunOfFailuresBecomesOneOutageWithItsRecoveryTime() {
        List<Outage> outages = Outages.find(List.of(c(0, true), c(15, false), c(30, false), c(45, false), c(60, true)), 2);

        assertEquals(1, outages.size());
        assertEquals(T0.plusSeconds(15), outages.get(0).start());
        assertEquals(T0.plusSeconds(60), outages.get(0).end());
        assertEquals(3, outages.get(0).downChecks());
        assertFalse(outages.get(0).ongoing());
    }

    @Test
    void anOutageThatHasNotEndedIsOngoing() {
        List<Outage> outages = Outages.find(List.of(c(0, true), c(15, false), c(30, false)), 2);
        assertEquals(1, outages.size());
        assertTrue(outages.get(0).ongoing());
    }

    @Test
    void runsShorterThanTheMinimumAreIgnored() {
        assertTrue(Outages.find(List.of(c(0, true), c(15, false), c(30, true)), 2).isEmpty());
        assertEquals(1, Outages.find(List.of(c(0, true), c(15, false), c(30, true)), 1).size());
    }

    @Test
    void separateOutagesStaySeparate() {
        List<Outage> outages = Outages.find(List.of(
                c(0, false), c(15, false), c(30, true), c(45, true), c(60, false), c(75, false)), 2);
        assertEquals(2, outages.size());
        assertFalse(outages.get(0).ongoing());
        assertTrue(outages.get(1).ongoing());
    }

    @Test
    void averageLatencyOnlyCountsGoodChecksInsideTheRange() {
        List<CheckPoint> checks = List.of(c(0, true), c(15, true), c(30, false), c(45, true));
        // Two good checks of 40 ms between 0 and 20 s; the failed check and later ones are excluded.
        assertEquals(40.0, Outages.averageUpLatency(checks, T0, T0.plusSeconds(20)).getAsDouble());
        assertTrue(Outages.averageUpLatency(checks, T0.plusSeconds(100), T0.plusSeconds(200)).isEmpty());
    }
}
