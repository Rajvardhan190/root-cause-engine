package com.rootcause.server.auth;

/** Thrown when a password-reset token is unknown, already used, or expired. */
public class InvalidResetTokenException extends RuntimeException {
    public InvalidResetTokenException(String message) {
        super(message);
    }
}
