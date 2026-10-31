package com.rootcause.server.alerts;

import java.io.IOException;

/**
 * Sends one JSON message to a web address and says what HTTP status came back.
 * A small interface so the senders can be tested without the internet.
 */
public interface HttpPoster {

    int postJson(String url, String json) throws IOException, InterruptedException;
}
