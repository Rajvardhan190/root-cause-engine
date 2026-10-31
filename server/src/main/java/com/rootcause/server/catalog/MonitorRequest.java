package com.rootcause.server.catalog;

import jakarta.validation.constraints.NotBlank;

/**
 * Request body for POST /api/services — add something to monitor.
 * `checkType` is optional: "HTTP" (default, a website), "TCP" (host:port), or
 * "PUSH" (no address — an app reports in with an API key; `url` is ignored).
 */
public record MonitorRequest(
        @NotBlank(message = "Name is required")
        @jakarta.validation.constraints.Size(max = 100, message = "Name is too long (100 characters at most)")
        String name,

        String url,

        String checkType
) {
}
