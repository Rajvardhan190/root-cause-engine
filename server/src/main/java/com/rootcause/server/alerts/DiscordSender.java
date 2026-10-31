package com.rootcause.server.alerts;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.Map;

/** Sends alerts to a Discord channel through its webhook link. */
@Component
public class DiscordSender implements AlertSender {

    /** Discord rejects messages over 2000 characters. */
    static final int MAX_LENGTH = 1900;

    private final HttpPoster http;
    private final ObjectMapper mapper;

    public DiscordSender(HttpPoster http, ObjectMapper mapper) {
        this.http = http;
        this.mapper = mapper;
    }

    @Override
    public String kind() {
        return "discord";
    }

    @Override
    public void send(String webhookUrl, String subject, String text) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("username", "Root-Cause Engine");
        body.put("content", AlertMessages.truncate(text, MAX_LENGTH));
        // Never let message text ping @everyone or roles.
        body.put("allowed_mentions", Map.of("parse", new String[0]));

        int status;
        try {
            status = http.postJson(webhookUrl, mapper.writeValueAsString(body));
        } catch (JsonProcessingException e) {
            throw new AlertDeliveryException("The message could not be prepared.");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new AlertDeliveryException("Sending was interrupted.");
        } catch (IOException e) {
            throw new AlertDeliveryException("Couldn't reach Discord. Check the server's internet connection.");
        }

        if (status == 200 || status == 204) {
            return;
        }
        throw new AlertDeliveryException(switch (status) {
            case 401, 403, 404 -> "Discord says that webhook doesn't exist any more. Create a new webhook and add it again.";
            case 429 -> "Discord is rate limiting this webhook. Try again in a minute.";
            default -> "Discord answered with an error (HTTP " + status + ").";
        });
    }
}
