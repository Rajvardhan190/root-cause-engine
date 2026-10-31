package com.rootcause.server.auth.dto;

import jakarta.validation.constraints.NotBlank;

/**
 * Request body for POST /api/auth/login.
 */
public record LoginRequest(
        @NotBlank(message = "Email is required")
        String email,

        @NotBlank(message = "Password is required")
        String password,

        /** "Remember me": false makes the session cookie end when the browser closes. */
        Boolean remember
) {
    public LoginRequest(String email, String password) {
        this(email, password, null);
    }
}
