package com.rootcause.server.alerts;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.Map;

/** Sends alerts to a Telegram chat through a bot. The target is "botToken|chatId". */
@Component
public class TelegramSender implements AlertSender {

    /** Telegram's limit is 4096 characters. */
    static final int MAX_LENGTH = 4000;

    private final HttpPoster http;
    private final ObjectMapper mapper;

    public TelegramSender(HttpPoster http, ObjectMapper mapper) {
        this.http = http;
        this.mapper = mapper;
    }

    @Override
    public String kind() {
        return "telegram";
    }

    @Override
    public void send(String target, String subject, String text) {
        int bar = target.indexOf('|');
        if (bar < 0) {
            throw new AlertDeliveryException("This Telegram channel is not set up correctly. Add it again.");
        }
        String token = target.substring(0, bar);
        String chatId = target.substring(bar + 1);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("chat_id", chatId);
        body.put("text", AlertMessages.truncate(text, MAX_LENGTH));
        body.put("disable_web_page_preview", true);

        int status;
        try {
            status = http.postJson("https://api.telegram.org/bot" + token + "/sendMessage",
                    mapper.writeValueAsString(body));
        } catch (JsonProcessingException e) {
            throw new AlertDeliveryException("The message could not be prepared.");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new AlertDeliveryException("Sending was interrupted.");
        } catch (IOException e) {
            throw new AlertDeliveryException("Couldn't reach Telegram. Check the server's internet connection.");
        }

        if (status == 200) {
            return;
        }
        throw new AlertDeliveryException(switch (status) {
            case 401, 404 -> "Telegram rejected the bot token. Check it with @BotFather and add the channel again.";
            case 400 -> "Telegram couldn't find that chat. Open the bot in Telegram and press Start (or add it to the group) first.";
            case 403 -> "The bot was blocked or removed from that chat.";
            case 429 -> "Telegram is rate limiting this bot. Try again in a minute.";
            default -> "Telegram answered with an error (HTTP " + status + ").";
        });
    }
}
