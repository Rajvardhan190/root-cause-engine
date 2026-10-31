package com.rootcause.server.catalog;

import jakarta.validation.constraints.NotBlank;

/**
 * Body of POST /api/projects: a customer's website or app and the parts it is
 * made of. Every part is optional (fill in only what you have).
 *
 * @param kind          "website" or "app"
 * @param name          what the customer calls the project, e.g. "My Shop"
 * @param frontendUrl   (website) the public address of the website
 * @param backendUrl    the backend / API health address
 * @param serverAddress the server as host:port, e.g. 45.12.9.3:22
 * @param dbHost        database host
 * @param dbPort        database port
 * @param dbType        database kind label, e.g. "PostgreSQL" (display only)
 */
public record ProjectRequest(
        @NotBlank(message = "Choose website or app") String kind,
        @NotBlank(message = "Give the project a name") String name,
        String frontendUrl,
        String backendUrl,
        String serverAddress,
        String dbHost,
        String dbPort,
        String dbType
) {
}
