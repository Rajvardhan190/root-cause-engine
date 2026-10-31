package com.rootcause.server.alerts;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.util.Map;

/** Sends alerts to a Slack channel through an "incoming webhook" link. */
@Component
public class SlackSender implements AlertSender {

    /** Slack accepts long messages, but alerts should stay short and readable. */
    static final int MAX_LENGTH = 3000;

    private final HttpPoster http;
    private final ObjectMapper mapper;

    public SlackSender(HttpPoster http, ObjectMapper mapper) {
        this.http = http;
        this.mapper = mapper;
    }

    @Override
    public String kind() {
        return "slack";
    }

    @Override
    public void send(String webhookUrl, String subject, String text) {
        int status;
        try {
            // Slack formats <!channel>-style mentions only when written exactly so; plain text is sent as is.
            status = http.postJson(webhookUrl, mapper.writeValueAsString(Map.of(
                    "text", AlertMessages.truncate(text, MAX_LENGTH))));
        } catch (JsonProcessingException e) {
            throw new AlertDeliveryException("The message could not be prepared.");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new AlertDeliveryException("Sending was interrupted.");
        } catch (IOException e) {
            throw new AlertDeliveryException("Couldn't reach Slack. Check the server's internet connection.");
        }

        if (status == 200) {
            return;
        }
        throw new AlertDeliveryException(switch (status) {
            case 403, 404, 410 -> "Slack says that webhook doesn't work any more (removed, or the channel was archived). Create a new one and add it again.";
            case 429 -> "Slack is rate limiting this webhook. Try again in a minute.";
            default -> "Slack answered with an error (HTTP " + status + ").";
        });
    }
}
