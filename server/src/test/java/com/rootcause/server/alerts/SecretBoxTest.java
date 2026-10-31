package com.rootcause.server.alerts;

import org.junit.jupiter.api.Test;

import java.util.Base64;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/** Secrets must come back exactly, never appear in the stored text, and resist tampering. */
class SecretBoxTest {

    private final SecretBox box = new SecretBox("test-secret-one");

    @Test
    void aValueComesBackExactlyAsItWentIn() {
        String webhook = "https://discord.com/api/webhooks/123456789012345678/abc-DEF_ghi";
        assertEquals(webhook, box.decrypt(box.encrypt(webhook)));
    }

    @Test
    void unicodeAndEmptyValuesWork() {
        assertEquals("héllo ✅ 你好", box.decrypt(box.encrypt("héllo ✅ 你好")));
        assertEquals("", box.decrypt(box.encrypt("")));
    }

    @Test
    void theStoredTextDoesNotContainTheSecret() {
        String stored = box.encrypt("super-secret-token-123456");
        assertFalse(stored.contains("super-secret"));
        assertFalse(new String(Base64.getDecoder().decode(stored)).contains("super-secret"));
    }

    @Test
    void theSameValueEncryptsDifferentlyEachTime() {
        assertNotEquals(box.encrypt("same"), box.encrypt("same"));
    }

    @Test
    void aDifferentKeyCannotReadIt() {
        String stored = box.encrypt("secret");
        SecretBox other = new SecretBox("a-completely-different-key");
        assertThrows(IllegalStateException.class, () -> other.decrypt(stored));
    }

    @Test
    void changedDataIsDetected() {
        byte[] bytes = Base64.getDecoder().decode(box.encrypt("secret"));
        bytes[bytes.length - 1] ^= 0x01; // flip one bit
        String tampered = Base64.getEncoder().encodeToString(bytes);
        assertThrows(IllegalStateException.class, () -> box.decrypt(tampered));
    }

    @Test
    void garbageIsRejectedWithAClearError() {
        assertThrows(IllegalStateException.class, () -> box.decrypt("not base64 !!"));
        assertThrows(IllegalStateException.class, () -> box.decrypt("AAAA"));
    }
}
