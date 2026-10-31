package com.rootcause.server.catalog;

import jakarta.validation.constraints.NotBlank;

/**
 * Body of POST /api/projects/{name}/parts: add one more part to a project that
 * already exists.
 *
 * @param role    "frontend" (website), "backend", "server" or "database"
 * @param address the web address (frontend, backend) or host:port (server)
 * @param dbHost  database host (role database)
 * @param dbPort  database port (role database)
 * @param dbType  database kind label, e.g. "PostgreSQL" (display only)
 */
public record ProjectPartRequest(
        @NotBlank(message = "Choose which part to add") String role,
        String address,
        String dbHost,
        String dbPort,
        String dbType
) {
}
