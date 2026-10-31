package com.rootcause.server.user;

/**
 * A user's access level. Mirrors the frontend's UserRole ("user" | "admin").
 * Stored as a string in the database (see {@link User}) so the column stays
 * human-readable rather than an opaque ordinal.
 */
public enum Role {
    USER,
    ADMIN
}
