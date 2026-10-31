package com.rootcause.server.auth.dto;

/**
 * Response for signup or login: the JWT the client stores and sends back as a
 * Bearer token, plus the user it belongs to.
 *
 * When the account has two-step login switched on, the password alone isn't
 * enough: {@code token} and {@code user} are null, {@code twoStepRequired} is
 * true and {@code ticket} must be sent back with the code from the
 * authenticator app (POST /api/auth/login/two-step).
 */
public record AuthResponse(
        String token,
        UserDto user,
        boolean twoStepRequired,
        String ticket,
        /** The account must first confirm its email with the code we emailed (POST /api/auth/verify-email). */
        boolean verificationRequired
) {
    public static AuthResponse signedIn(String token, UserDto user) {
        return new AuthResponse(token, user, false, null, false);
    }

    public static AuthResponse needsCode(String ticket) {
        return new AuthResponse(null, null, true, ticket, false);
    }

    public static AuthResponse needsVerification(String ticket) {
        return new AuthResponse(null, null, false, ticket, true);
    }
}
