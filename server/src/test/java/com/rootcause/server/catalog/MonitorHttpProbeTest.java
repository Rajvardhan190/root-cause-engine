package com.rootcause.server.catalog;

import com.rootcause.server.incidents.IncidentRepository;
import com.rootcause.server.incidents.IncidentService;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;

/**
 * Real network checks against a tiny web server started just for the test:
 * the status code and keyword rules must work on actual HTTP responses.
 */
class MonitorHttpProbeTest {

    private HttpServer server;
    private String base;
    private MonitorService monitor;

    @BeforeEach
    void setUp() throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/ok", exchange -> reply(exchange, 200, "<h1>Welcome home</h1>"));
        server.createContext("/maintenance", exchange -> reply(exchange, 200, "<h1>Back soon</h1>"));
        server.createContext("/denied", exchange -> reply(exchange, 401, "no entry"));
        server.createContext("/broken", exchange -> reply(exchange, 500, "Welcome home"));
        server.start();
        base = "http://127.0.0.1:" + server.getAddress().getPort();

        monitor = new MonitorService(
                mock(ServiceRepository.class), mock(CheckResultRepository.class),
                new IncidentService(mock(IncidentRepository.class)));
    }

    @AfterEach
    void tearDown() {
        server.stop(0);
    }

    private static void reply(com.sun.net.httpserver.HttpExchange exchange, int code, String body) throws java.io.IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        exchange.sendResponseHeaders(code, bytes.length);
        exchange.getResponseBody().write(bytes);
        exchange.close();
    }

    @Test
    void aNormalPageIsUp() {
        assertTrue(monitor.probe("HTTP", base + "/ok").up());
    }

    @Test
    void anErrorPageIsDown() {
        assertFalse(monitor.probe("HTTP", base + "/broken").up());
    }

    @Test
    void theKeywordMustBeOnThePage() {
        assertTrue(monitor.probe("HTTP", base + "/ok", null, "Welcome").up());
        // The page loads fine, but it is the "back soon" page, not the real one.
        assertFalse(monitor.probe("HTTP", base + "/maintenance", null, "Welcome").up());
    }

    @Test
    void aGoodKeywordOnAnErrorPageIsStillDown() {
        assertFalse(monitor.probe("HTTP", base + "/broken", null, "Welcome").up());
    }

    @Test
    void anExpectedStatusOfFourOhOneCanMeanUp() {
        // A login-protected API correctly answering 401 is healthy for this check.
        assertTrue(monitor.probe("HTTP", base + "/denied", 401, null).up());
        assertFalse(monitor.probe("HTTP", base + "/denied").up());
        assertFalse(monitor.probe("HTTP", base + "/ok", 401, null).up());
    }

    @Test
    void anUnreachableAddressIsDown() {
        assertFalse(monitor.probe("HTTP", "http://127.0.0.1:1/").up());
    }

    @Test
    void aPortCheckSeesAnOpenAndAClosedPort() {
        assertTrue(monitor.probe("TCP", "tcp://127.0.0.1:" + server.getAddress().getPort()).up());
        assertFalse(monitor.probe("TCP", "tcp://127.0.0.1:1").up());
    }
}
