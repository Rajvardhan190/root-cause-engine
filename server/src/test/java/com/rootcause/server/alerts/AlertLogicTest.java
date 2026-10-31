package com.rootcause.server.alerts;

import com.rootcause.server.alerts.AlertMessages.IncidentInfo;
import com.rootcause.server.alerts.AlertPlanner.Candidate;
import com.rootcause.server.alerts.AlertPlanner.Group;
import com.rootcause.server.alerts.ChannelValidator.Validated;
import com.rootcause.server.diagnosis.Diagnosis;
import com.rootcause.server.diagnosis.Suggestion;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** The message wording, the one-alert-per-outage grouping, and the input checks for new channels. */
class AlertLogicTest {

    private static final Instant T0 = Instant.parse("2026-10-22T14:00:00Z");

    // ---- messages ----

    private static final IncidentInfo INCIDENT =
            new IncidentInfo("INC-4503", "Shop Database is down", "Shop Database", "2026-10-22 14:02");

    private static Diagnosis diagnosis(String state, String headline, List<Diagnosis.Cause> causes,
                                       List<Diagnosis.Affected> affected) {
        return new Diagnosis(state, headline, "summary", causes, affected, List.of(), "now",
                Diagnosis.SUGGESTION_NOTE, Diagnosis.DISCLAIMER);
    }

    private static Diagnosis.Cause cause(String confidence) {
        return new Diagnosis.Cause("db", "Shop Database", "database", 90, confidence, "DATABASE_DOWN",
                List.of("It failed first."),
                List.of(new Suggestion("quick", "Restart the database service", List.of("x"), List.of(), null),
                        new Suggestion("proper", "Find out why it stopped", List.of("y"), List.of(), null)));
    }

    @Test
    void anOpenedMessageNamesTheCauseWhoElseWasAffectedAndWhatToTryFirst() {
        Diagnosis d = diagnosis("found", "Likely cause: Shop Database", List.of(cause("high")),
                List.of(new Diagnosis.Affected("api", "Shop Backend", "backend", "t", null, "x"),
                        new Diagnosis.Affected("web", "Shop Website", "frontend", "t", null, "x")));

        String text = AlertMessages.opened(INCIDENT, d, "http://localhost:5173/incidents/INC-4503");

        assertTrue(text.startsWith("🔴 Shop Database is down (INC-4503)"), text);
        assertTrue(text.contains("Likely cause: Shop Database (high confidence, a best guess)"), text);
        assertTrue(text.contains("Also affected: Shop Backend and Shop Website"), text);
        assertTrue(text.contains("Started: 2026-10-22 14:02"), text);
        assertTrue(text.contains("Try first: Restart the database service (possible fix, not guaranteed)"), text);
        assertTrue(text.endsWith("Open: http://localhost:5173/incidents/INC-4503"), text);
    }

    @Test
    void theQuickFixNotTheProperFixIsOfferedFirst() {
        Diagnosis d = diagnosis("found", "Likely cause: X", List.of(cause("medium")), List.of());
        String text = AlertMessages.opened(INCIDENT, d, "link");
        assertFalse(text.contains("Find out why it stopped"));
        assertFalse(text.contains("Also affected"));
    }

    @Test
    void whenNoCauseIsKnownTheMessageSaysSoHonestly() {
        String unclear = AlertMessages.opened(INCIDENT, Diagnosis.unclear("no history", "now"), "link");
        assertTrue(unclear.contains("We couldn't work out a likely cause yet."), unclear);
        assertFalse(unclear.contains("best guess"));

        String none = AlertMessages.opened(INCIDENT, null, "link");
        assertTrue(none.contains("We couldn't work out a likely cause yet."));
    }

    @Test
    void aResolvedMessageSaysHowLongItWasDown() {
        String text = AlertMessages.resolved(INCIDENT, 185, "http://x/y");
        assertTrue(text.startsWith("✅ Shop Database recovered after 3 minutes (INC-4503)"), text);
        assertTrue(text.endsWith("Open: http://x/y"));
    }

    @Test
    void durationsAreReadable() {
        assertEquals("1 second", AlertMessages.duration(1));
        assertEquals("45 seconds", AlertMessages.duration(45));
        assertEquals("3 minutes", AlertMessages.duration(180));
        assertEquals("2 hours", AlertMessages.duration(7200));
        assertFalse(AlertMessages.duration(-9).startsWith("-"));
    }

    @Test
    void longTextIsCutWithAnEllipsisAndShortTextIsLeftAlone() {
        assertEquals("abc", AlertMessages.truncate("abc", 10));
        String cut = AlertMessages.truncate("x".repeat(50), 10);
        assertEquals(10, cut.length());
        assertTrue(cut.endsWith("…"));
        assertNull(AlertMessages.truncate(null, 10));
    }

    @Test
    void subjectsForEmailAreShortAndClear() {
        assertEquals("[Alert] Shop Database is down", AlertMessages.openedSubject(INCIDENT));
        assertEquals("[Recovered] Shop Database", AlertMessages.resolvedSubject(INCIDENT));
        assertTrue(AlertMessages.test().contains("alerts to this channel work"));
    }

    // ---- one alert per outage ----

    private static Candidate c(String incident, String service, int secondsIn, String cause) {
        return new Candidate(incident, service, T0.plusSeconds(secondsIn), cause);
    }

    @Test
    void threeIncidentsFromOneOutageBecomeOneAlert() {
        List<Group> groups = AlertPlanner.group(List.of(
                c("INC-3", "web", 60, "db"),
                c("INC-2", "api", 30, "db"),
                c("INC-1", "db", 0, "db")));

        assertEquals(1, groups.size());
        assertEquals("INC-1", groups.get(0).primary().incidentId(), "the cause's own incident is the one alerted");
        assertEquals(2, groups.get(0).covered().size());
    }

    @Test
    void ifTheCausesOwnIncidentIsMissingTheEarliestOneIsUsed() {
        List<Group> groups = AlertPlanner.group(List.of(c("INC-3", "web", 60, "db"), c("INC-2", "api", 30, "db")));

        assertEquals(1, groups.size());
        assertEquals("INC-2", groups.get(0).primary().incidentId());
        assertEquals(List.of("INC-3"), groups.get(0).covered().stream().map(Candidate::incidentId).toList());
    }

    @Test
    void separateProblemsStaySeparate() {
        List<Group> groups = AlertPlanner.group(List.of(c("INC-1", "db", 0, "db"), c("INC-2", "web", 10, "web")));
        assertEquals(2, groups.size());
        assertTrue(groups.get(0).covered().isEmpty());
    }

    @Test
    void anIncidentWithNoKnownCauseIsItsOwnGroup() {
        List<Group> groups = AlertPlanner.group(List.of(c("INC-1", "svc", 0, null)));
        assertEquals(1, groups.size());
        assertEquals("INC-1", groups.get(0).primary().incidentId());
    }

    @Test
    void groupsAreOrderedByWhenTheyStarted() {
        List<Group> groups = AlertPlanner.group(List.of(c("INC-9", "web", 100, "web"), c("INC-1", "db", 0, "db")));
        assertEquals("INC-1", groups.get(0).primary().incidentId());
        assertEquals("INC-9", groups.get(1).primary().incidentId());
    }

    // ---- new channel input ----

    private static final String DISCORD = "https://discord.com/api/webhooks/123456789012345678/abcDEF_ghi-JKLmnop0123456789";
    private static final String TOKEN = "123456789:ABCdefGHIjklMNOpqrSTUvwxYZ0123456789";

    @Test
    void aRealLookingDiscordWebhookIsAcceptedAndMasked() {
        Validated v = ChannelValidator.validate("discord", DISCORD, null, null, null);
        assertEquals("discord", v.kind());
        assertEquals(DISCORD, v.target());
        assertEquals("Discord webhook ending …6789", v.hint());
        assertFalse(v.hint().contains("abcDEF"), "the hint must not reveal the secret");
    }

    @Test
    void onlyDiscordsOwnAddressIsAccepted() {
        for (String bad : List.of(
                "https://evil.example.com/api/webhooks/123456789012345678/abcDEF_ghi-JKLmnop0123456789",
                "http://discord.com/api/webhooks/123456789012345678/abcDEF_ghi-JKLmnop0123456789",
                "https://discord.com.evil.com/api/webhooks/123456789012345678/abcDEF_ghi-JKLmnop0123456789",
                "https://discord.com/api/webhooks/123/short",
                "http://localhost:8080/internal",
                "")) {
            assertThrows(IllegalArgumentException.class,
                    () -> ChannelValidator.validate("discord", bad, null, null, null), bad);
        }
    }

    @Test
    void aTelegramBotAndChatAreAcceptedAndMasked() {
        Validated v = ChannelValidator.validate("telegram", null, TOKEN, "-100123456789", null);
        assertEquals("telegram", v.kind());
        assertEquals(TOKEN + "|-100123456789", v.target());
        assertEquals("Telegram chat -100123456789 (bot ending …6789)", v.hint());
        assertFalse(v.hint().contains("ABCdef"));
        assertEquals("@mychannel", ChannelValidator.validate("telegram", null, TOKEN, "@mychannel", null).target().split("\\|")[1]);
    }

    @Test
    void badTelegramInputIsRejectedWithAHelpfulMessage() {
        assertTrue(assertThrows(IllegalArgumentException.class,
                () -> ChannelValidator.validate("telegram", null, "nope", "123456", null)).getMessage().contains("BotFather"));
        assertTrue(assertThrows(IllegalArgumentException.class,
                () -> ChannelValidator.validate("telegram", null, TOKEN, "hello world", null)).getMessage().contains("chat id"));
    }

    @Test
    void emailAddressesAreCheckedAndPartlyHidden() {
        Validated v = ChannelValidator.validate("email", null, null, null, "raj@example.com");
        assertEquals("raj@example.com", v.target());
        assertEquals("Email to r***@example.com", v.hint());
        for (String bad : List.of("", "plainaddress", "a@b", "two@@example.com", "spa ce@example.com")) {
            assertThrows(IllegalArgumentException.class,
                    () -> ChannelValidator.validate("email", null, null, null, bad), bad);
        }
    }

    @Test
    void anUnknownKindIsRejected() {
        assertThrows(IllegalArgumentException.class, () -> ChannelValidator.validate("sms", null, null, null, null));
        assertThrows(IllegalArgumentException.class, () -> ChannelValidator.validate(null, null, null, null, null));
    }
}
