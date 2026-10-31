package com.rootcause.server.auth.dto;

/**
 * Response for POST /api/auth/forgot-password.
 *   message - what to tell the user.
 *   token   - the reset code, when an account was found (null otherwise).
 *             Returned directly only because this local app has no mail
 *             server; a real app would email a reset link instead.
 */
public record ForgotPasswordResponse(
        String message,
        String token
) {
}
