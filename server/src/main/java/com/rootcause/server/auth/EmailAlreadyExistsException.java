package com.rootcause.server.auth;

/** Thrown when signup is attempted with an email that is already registered. */
public class EmailAlreadyExistsException extends RuntimeException {
    public EmailAlreadyExistsException(String message) {
        super(message);
    }
}
