package com.rootcause.server.alerts;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class CertificateAndSlackTest {

    private static final Instant NOW = Instant.parse("2026-10-22T12:00:00Z");

    @Test
    void warningsComeAtFourteenDaysThreeDaysAndExpiry() {
        assertNull(CertificateWatcher.stage(30));
        assertNull(CertificateWatcher.stage(15));
        assertEquals(14, CertificateWatcher.stage(14));
        assertEquals(14, CertificateWatcher.stage(4));
        assertEquals(3, CertificateWatcher.stage(3));
        assertEquals(3, CertificateWatcher.stage(0));
        assertEquals(0, CertificateWatcher.stage(-1));
    }

    @Test
    void daysLeftRoundsDownAndGoesNegativeOnceExpired() {
        assertEquals(10, CertificateWatcher.daysLeft(NOW.plusSeconds(10 * 86_400 + 3600), NOW));
        assertEquals(0, CertificateWatcher.daysLeft(NOW.plusSeconds(3600), NOW));
        assertEquals(-1, CertificateWatcher.daysLeft(NOW.minusSeconds(60), NOW));
    }

    @Test
    void theMessagesAreClear() {
        String soon = CertificateWatcher.message("Shop Website", NOW.plusSeconds(5 * 86_400), 5, "Let's Encrypt");
        assertTrue(soon.contains("expires in 5 days"), soon);
        assertTrue(soon.contains("2026-10-27"), soon);
        assertTrue(soon.contains("Let's Encrypt"));
        assertTrue(CertificateWatcher.message("Shop", NOW, 1, null).contains("in 1 day,"));
        assertTrue(CertificateWatcher.message("Shop", NOW.minusSeconds(10), -1, null).contains("EXPIRED"));
    }

    @Test
    void theIssuerIsShownByItsOrganisation() {
        assertEquals("Let's Encrypt", com.rootcause.server.catalog.MonitorService.issuerName("CN=R11,O=Let's Encrypt,C=US"));
        assertEquals("Google Trust Services", com.rootcause.server.catalog.MonitorService.issuerName(
                "CN=WR2,O=Google Trust Services,C=US"));
        assertEquals("My CA", com.rootcause.server.catalog.MonitorService.issuerName("CN=My CA"));
        assertEquals("Acme, Inc.", com.rootcause.server.catalog.MonitorService.issuerName("CN=X,O=\"Acme, Inc.\",C=US"));
        assertNull(com.rootcause.server.catalog.MonitorService.issuerName(null));
    }

    @Test
    void onlyRealSlackWebhooksAreAccepted() {
        var ok = ChannelValidator.validate("slack",
                "https://hooks.slack.com/services/" + "T0123ABCD/B0456EFGH/abcdefghijklmnopqrstuvwx", null, null, null);
        assertEquals("slack", ok.kind());
        assertEquals("Slack webhook ending …uvwx", ok.hint());

        for (String bad : new String[]{
                "https://evil.example.com/services/T0123ABCD/B0456EFGH/abcdefghijklmnopqrstuvwx",
                "http://hooks.slack.com/services/" + "T0123ABCD/B0456EFGH/abcdefghijklmnopqrstuvwx",
                "https://hooks.slack.com.evil.com/services/T0123ABCD/B0456EFGH/abcdefghijklmnopqrstuvwx",
                "https://hooks.slack.com/services/T0123ABCD/B0456EFGH/short",
                ""}) {
            assertThrows(IllegalArgumentException.class, () -> ChannelValidator.validate("slack", bad, null, null, null), bad);
        }
    }

    @Test
    void slackGetsAPlainTextMessageAndErrorsAreExplained() throws Exception {
        AtomicReference<String> body = new AtomicReference<>();
        AtomicReference<Integer> answer = new AtomicReference<>(200);
        HttpPoster poster = (url, json) -> {
            body.set(json);
            return answer.get();
        };
        SlackSender slack = new SlackSender(poster, new ObjectMapper());
        slack.send("https://hooks.slack.com/services/T1/B1/x", "s", "🔴 Shop is down");
        assertEquals("🔴 Shop is down", new ObjectMapper().readTree(body.get()).get("text").asText());

        answer.set(404);
        AlertDeliveryException gone = assertThrows(AlertDeliveryException.class, () -> slack.send("u", "s", "t"));
        assertTrue(gone.getMessage().contains("doesn't work any more"));
    }
}
