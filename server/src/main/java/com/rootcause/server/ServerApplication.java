package com.rootcause.server;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Entry point for the Root Cause Engine backend.
 *
 * @EnableScheduling turns on the background timer used by the live website
 * monitor (see catalog/MonitorScheduler) — the first piece of *real*
 * measurement: the backend periodically pings the URLs the user adds and
 * records their actual response time and up/down status.
 */
@SpringBootApplication
@EnableScheduling
public class ServerApplication {

    public static void main(String[] args) {
        // Before any address is looked up: keep DNS answers, so a checked address can't change a moment later.
        com.rootcause.server.catalog.TargetPolicy.pinDnsAnswers();
        SpringApplication.run(ServerApplication.class, args);
    }
}
