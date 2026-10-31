package com.rootcause.server.alerts;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Sends through the REAL HTTP client to a small web server started for the
 * test, so the actual request (method, headers, JSON body) and the handling of
 * real status codes are verified, not just a fake.
 */
class RealHttpDeliveryTest {

    private static final ObjectMapper MAPPER = new ObjectMapper();

    private HttpServer server;
    private String url;
    private final AtomicReference<String> method = new AtomicReference<>();
    private final AtomicReference<String> contentType = new AtomicReference<>();
    private final AtomicReference<String> body = new AtomicReference<>();
    private final AtomicInteger answer = new AtomicInteger(204);

    @BeforeEach
    void setUp() throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/hook", exchange -> {
            method.set(exchange.getRequestMethod());
            contentType.set(exchange.getRequestHeaders().getFirst("Content-Type"));
            body.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            exchange.sendResponseHeaders(answer.get(), -1);
            exchange.close();
        });
        server.start();
        url = "http://127.0.0.1:" + server.getAddress().getPort() + "/hook";
    }

    @AfterEach
    void tearDown() {
        server.stop(0);
    }

    @Test
    void aDiscordMessageGoesOutAsARealJsonPost() throws Exception {
        new DiscordSender(new JavaHttpPoster(), MAPPER).send(url, "subject", "🔴 Shop is down\nLikely cause: Database");

        assertEquals("POST", method.get());
        assertTrue(contentType.get().startsWith("application/json"), contentType.get());
        JsonNode json = MAPPER.readTree(body.get());
        assertEquals("🔴 Shop is down\nLikely cause: Database", json.get("content").asText());
        assertEquals("Root-Cause Engine", json.get("username").asText());
        assertEquals(0, json.get("allowed_mentions").get("parse").size());
    }

    @Test
    void realErrorStatusesBecomeHelpfulMessages() {
        answer.set(404);
        AlertDeliveryException gone = assertThrows(AlertDeliveryException.class,
                () -> new DiscordSender(new JavaHttpPoster(), MAPPER).send(url, "s", "x"));
        assertTrue(gone.getMessage().contains("doesn't exist any more"));

        answer.set(429);
        AlertDeliveryException limited = assertThrows(AlertDeliveryException.class,
                () -> new DiscordSender(new JavaHttpPoster(), MAPPER).send(url, "s", "x"));
        assertTrue(limited.getMessage().contains("rate limiting"));
    }

    @Test
    void aServerThatIsNotThereIsReportedPolitelyAndWithoutTheAddress() {
        server.stop(0);
        AlertDeliveryException e = assertThrows(AlertDeliveryException.class,
                () -> new DiscordSender(new JavaHttpPoster(), MAPPER).send(url, "s", "x"));
        assertTrue(e.getMessage().startsWith("Couldn't reach Discord"));
        assertTrue(!e.getMessage().contains("127.0.0.1"));
    }
}
