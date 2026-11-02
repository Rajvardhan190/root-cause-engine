package com.rootcause.server.live;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class LiveEventsTest {

    @Test
    void oneAccountKeepsAtMostThreeLiveConnections() {
        LiveEvents live = new LiveEvents();
        for (int i = 0; i < 10; i++) {
            live.register("a@x");
        }
        assertEquals(LiveEvents.MAX_PER_USER, live.clientCount("a@x"), "the oldest ones are closed");
        live.register("b@x");
        assertEquals(1, live.clientCount("b@x"), "other accounts are not affected");
        assertEquals(LiveEvents.MAX_PER_USER + 1, live.clientCount());
    }

    @Test
    void theSharedDemoAccountGetsMoreAndAnonymousGetsNone() {
        LiveEvents live = new LiveEvents();
        for (int i = 0; i < 40; i++) {
            live.register(com.rootcause.server.demo.DemoWorkspace.EMAIL);
        }
        assertEquals(LiveEvents.MAX_PER_DEMO, live.clientCount(com.rootcause.server.demo.DemoWorkspace.EMAIL));
        live.register(null);
        assertEquals(LiveEvents.MAX_PER_DEMO, live.clientCount());
    }
}
