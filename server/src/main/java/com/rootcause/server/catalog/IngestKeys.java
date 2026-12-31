package com.rootcause.server.catalog;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;

/**
 * API keys for apps that push data to a service. A key is 32 random bytes
 * (unguessable), shown to the user once; only its SHA-256 hash is stored, so a
 * database leak does not reveal working keys.
 */
public final class IngestKeys {

    private static final SecureRandom RANDOM = new SecureRandom();

    private IngestKeys() {
    }

    /** A new random key like "rce_Kf3...". */
    public static String generate() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return fromBytes(bytes);
    }

    /** The key made of these (secret, unguessable) bytes. */
    public static String fromBytes(byte[] bytes) {
        return "rce_" + Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    public static String hash(String key) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(key.trim().getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 is not available", e);
        }
    }
}
