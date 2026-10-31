package com.rootcause.server.auth;

/** The chosen password isn't acceptable; the message says why (see PasswordPolicy). */
public class WeakPasswordException extends RuntimeException {
    public WeakPasswordException(String message) {
        super(message);
    }
}
