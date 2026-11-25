package com.rootcause.server.demo;

import com.rootcause.server.auth.LoginThrottle;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import java.util.concurrent.ThreadLocalRandom;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * "Explore the live demo" needs no password, so it is limited per network
 * address: one address opening the demo over and over is told to wait (429),
 * while a different visitor is not. The limit is checked before anything
 * else, so it holds even here, where tests run with the demo switched off
 * (those answers are 404 "demo_off" instead of 200).
 */
@SpringBootTest
@AutoConfigureMockMvc
class DemoLoginLimitIntegrationTest {

    @Autowired
    private MockMvc mvc;

    /** A made-up address of its own, so other tests sharing the throttle don't interfere. */
    private static RequestPostProcessor from(String address) {
        return request -> {
            request.setRemoteAddr(address);
            return request;
        };
    }

    @Test
    void oneAddressIsToldToWaitAfterTooManyDemoSignIns() throws Exception {
        int n = ThreadLocalRandom.current().nextInt(1, 250);
        String flooder = "198.51.100." + n;
        String visitor = "203.0.113." + n;

        for (int i = 0; i < LoginThrottle.MAX_DEMOS_PER_ADDRESS; i++) {
            mvc.perform(post("/api/auth/demo").with(from(flooder))).andExpect(status().isNotFound());
        }
        mvc.perform(post("/api/auth/demo").with(from(flooder)))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.error").value("too_many_attempts"));

        mvc.perform(post("/api/auth/demo").with(from(visitor))).andExpect(status().isNotFound());
    }
}
