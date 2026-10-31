package com.rootcause.server.web;

/**
 * Uniform error body returned by {@link GlobalExceptionHandler}.
 *   error   - a short machine-ish code ("email_exists", "invalid_credentials",
 *             "validation_error", ...)
 *   message - a human-readable sentence safe to show the user
 */
public record ApiError(String error, String message) {
}
