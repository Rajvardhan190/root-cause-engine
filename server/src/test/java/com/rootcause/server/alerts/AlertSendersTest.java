package com.rootcause.server.alerts;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

/** What each sender puts on the wire, how it reacts to errors, and that no error ever reveals a secret. */
class AlertSendersTest {

    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final String WEBHOOK = "https://discord.com/api/webhooks/123456789012345678/abcDEF_ghi-JKLmnop0123456789";
    private static final String TOKEN = "123456789:ABCdefGHIjklMNOpqrSTUvwxYZ0123456789";

    /** Records what was posted and answers with a chosen status (or throws). */
    private static final class FakePoster implements HttpPoster {
        final List<String> urls = new ArrayList<>();
        final List<String> bodies = new ArrayList<>();
        int status = 204;
        IOException failure;

        @Override
        public int postJson(String url, String json) throws IOException {
            urls.add(url);
            bodies.add(json);
            if (failure != null) {
                throw failure;
            }
            return status;
        }
    }

    // ---- Discord ----

    @Test
    void discordSendsTheMessageToTheWebhookWithoutAllowingPings() throws Exception {
        FakePoster poster = new FakePoster();
        new DiscordSender(poster, MAPPER).send(WEBHOOK, "ignored", "Hello @everyone");

        assertEquals(WEBHOOK, poster.urls.get(0));
        JsonNode body = MAPPER.readTree(poster.bodies.get(0));
        assertEquals("Hello @everyone", body.get("content").asText());
        assertEquals("Root-Cause Engine", body.get("username").asText());
        assertEquals(0, body.get("allowed_mentions").get("parse").size(), "no @everyone or role pings are allowed");
    }

    @Test
    void discordCutsMessagesThatAreTooLong() throws Exception {
        FakePoster poster = new FakePoster();
        new DiscordSender(poster, MAPPER).send(WEBHOOK, "", "y".repeat(5000));
        assertTrue(MAPPER.readTree(poster.bodies.get(0)).get("content").asText().length() <= 2000);
    }

    @Test
    void discordTurnsErrorsIntoHelpfulMessagesThatNeverContainTheWebhook() {
        for (int status : new int[] {400, 401, 404, 429, 500}) {
            FakePoster poster = new FakePoster();
            poster.status = status;
            AlertDeliveryException e = assertThrows(AlertDeliveryException.class,
                    () -> new DiscordSender(poster, MAPPER).send(WEBHOOK, "", "x"));
            assertFalse(e.getMessage().contains("abcDEF"), "HTTP " + status);
            assertFalse(e.getMessage().contains("webhooks/"), "HTTP " + status);
        }
        FakePoster gone = new FakePoster();
        gone.status = 404;
        assertTrue(assertThrows(AlertDeliveryException.class, () -> new DiscordSender(gone, MAPPER).send(WEBHOOK, "", "x"))
                .getMessage().contains("doesn't exist any more"));
    }

    @Test
    void discordReportsAnUnreachableInternetPolitely() {
        FakePoster poster = new FakePoster();
        poster.failure = new IOException("connect failed to https://discord.com/api/webhooks/SECRET");
        AlertDeliveryException e = assertThrows(AlertDeliveryException.class,
                () -> new DiscordSender(poster, MAPPER).send(WEBHOOK, "", "x"));
        assertTrue(e.getMessage().startsWith("Couldn't reach Discord"));
        assertFalse(e.getMessage().contains("SECRET"));
    }

    // ---- Telegram ----

    @Test
    void telegramPostsToTheBotsSendMessageAddress() throws Exception {
        FakePoster poster = new FakePoster();
        poster.status = 200;
        new TelegramSender(poster, MAPPER).send(TOKEN + "|-100123456789", "ignored", "Hello");

        assertEquals("https://api.telegram.org/bot" + TOKEN + "/sendMessage", poster.urls.get(0));
        JsonNode body = MAPPER.readTree(poster.bodies.get(0));
        assertEquals("-100123456789", body.get("chat_id").asText());
        assertEquals("Hello", body.get("text").asText());
        assertTrue(body.get("disable_web_page_preview").asBoolean());
        assertFalse(poster.bodies.get(0).contains(TOKEN), "the token goes in the address only, never in the body");
    }

    @Test
    void telegramErrorsAreHelpfulAndNeverContainTheToken() {
        for (int status : new int[] {400, 401, 403, 404, 429, 500}) {
            FakePoster poster = new FakePoster();
            poster.status = status;
            AlertDeliveryException e = assertThrows(AlertDeliveryException.class,
                    () -> new TelegramSender(poster, MAPPER).send(TOKEN + "|123456", "", "x"));
            assertFalse(e.getMessage().contains("ABCdef"), "HTTP " + status);
        }
        FakePoster noChat = new FakePoster();
        noChat.status = 400;
        assertTrue(assertThrows(AlertDeliveryException.class, () -> new TelegramSender(noChat, MAPPER).send(TOKEN + "|1234", "", "x"))
                .getMessage().contains("press Start"));
    }

    @Test
    void telegramRejectsABrokenStoredTarget() {
        assertThrows(AlertDeliveryException.class,
                () -> new TelegramSender(new FakePoster(), MAPPER).send("no-separator", "", "x"));
    }

    // ---- Email ----

    @Test
    void emailIsSentWithTheSubjectAndTextFromTheConfiguredAddress() {
        JavaMailSender mail = mock(JavaMailSender.class);
        new EmailSender("smtp.example.com", "alerts@example.com", mail).send("raj@example.com", "[Alert] Down", "Body text");

        org.mockito.ArgumentCaptor<SimpleMailMessage> captor = org.mockito.ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mail).send(captor.capture());
        SimpleMailMessage m = captor.getValue();
        assertEquals("alerts@example.com", m.getFrom());
        assertEquals("raj@example.com", m.getTo()[0]);
        assertEquals("[Alert] Down", m.getSubject());
        assertEquals("Body text", m.getText());
    }

    @Test
    void emailIsOffWhenNoSmtpServerIsConfigured() {
        EmailSender off = new EmailSender("", 587, "", "", "");
        assertFalse(off.isConfigured());
        assertTrue(assertThrows(AlertDeliveryException.class, () -> off.send("a@b.co", "s", "t"))
                .getMessage().contains("isn't set up"));
        assertTrue(new EmailSender("smtp.example.com", "from@example.com", mock(JavaMailSender.class)).isConfigured());
    }

    @Test
    void emailFailuresAreReportedWithoutServerDetails() {
        JavaMailSender mail = mock(JavaMailSender.class);
        doThrow(new MailSendException("535 auth failed for user secretuser at smtp.secret.host")).when(mail)
                .send(any(SimpleMailMessage.class));

        AlertDeliveryException e = assertThrows(AlertDeliveryException.class,
                () -> new EmailSender("smtp.secret.host", "from@example.com", mail).send("a@b.co", "s", "t"));
        assertFalse(e.getMessage().contains("secret"));
    }
}
