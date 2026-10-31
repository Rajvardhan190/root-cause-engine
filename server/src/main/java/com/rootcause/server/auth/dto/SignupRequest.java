package com.rootcause.server.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Request body for POST /api/auth/signup. Field names match the frontend
 * signup form (name, email, company, password). Validation mirrors the
 * form's own rules (password at least 8 characters).
 */
public record SignupRequest(
        @NotBlank(message = "Name is required")
        @Size(max = 100, message = "Name is too long (100 characters at most)")
        String name,

        @NotBlank(message = "Email is required")
        @Email(message = "Enter a valid email address")
        @Size(max = 254, message = "Email is too long")
        String email,

        @NotBlank(message = "Company is required")
        @Size(max = 100, message = "Company is too long (100 characters at most)")
        String company,

        @NotBlank(message = "Password is required")
        @Size(min = 8, max = 64, message = "Password must be 8 to 64 characters")
        String password
) {
}
