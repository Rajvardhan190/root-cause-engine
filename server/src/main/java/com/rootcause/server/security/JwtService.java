package com.rootcause.server.security;

import com.rootcause.server.user.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

/**
 * Issues and verifies JSON Web Tokens.
 *
 * A token's subject is the user's id; the role is carried as an extra claim
 * so the auth filter can rebuild the user's authorities without a database
 * hit on every request. Tokens are signed with HMAC-SHA256 using the secret
 * from configuration (app.jwt.secret) — the same secret must verify them, so
 * it has to stay stable across restarts and secret in production.
 */
@Service
public class JwtService {

    private final SecretKey key;
    private final long expirationMs;

    public JwtService(
            @Value("${app.jwt.secret}") String secret,
            @Value("${app.jwt.expiration-ms}") long expirationMs
    ) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.expirationMs = expirationMs;
    }

    /** Create a signed token for the given user ("remember me" on). */
    public String generateToken(User user) {
        return generateToken(user, true);
    }

    /**
     * Create a signed token. {@code remember} is kept inside it ("rem"), so a renewed
     * session cookie stays a browser-session cookie when the person didn't tick "Remember me".
     */
    public String generateToken(User user, boolean remember) {
        Date now = new Date();
        Date expiry = new Date(now.getTime() + expirationMs);
        return Jwts.builder()
                .subject(user.getId().toString())
                .claim("role", user.getRole().name())
                .claim("email", user.getEmail())
                // "Sign out everywhere" raises the account's version, which makes every older token invalid.
                .claim("tv", user.getTokenVersion())
                .claim("rem", remember)
                .issuedAt(now)
                .expiration(expiry)
                .signWith(key)
                .compact();
    }

    public long getExpirationMs() {
        return expirationMs;
    }

    /**
     * A short-lived ticket proving the password was right, used only to finish
     * a two-step login. It can't be used as a login token (see JwtAuthFilter).
     */
    public String generateTwoStepTicket(User user) {
        Date now = new Date();
        return Jwts.builder()
                .subject(user.getId().toString())
                .claim("purpose", "two-step")
                .claim("tv", user.getTokenVersion())
                .issuedAt(now)
                .expiration(new Date(now.getTime() + 5 * 60 * 1000))
                .signWith(key)
                .compact();
    }

    /** The user id from a valid two-step ticket, or null if it isn't one (or expired). */
    public java.util.UUID parseTwoStepTicket(String ticket) {
        return parseTicket(ticket, "two-step");
    }

    /**
     * A ticket for confirming the account's email with the emailed code (30
     * minutes). Like the two-step ticket, it can never be used as a login token.
     */
    public String generateVerifyTicket(User user) {
        return generateVerifyTicket(user.getId());
    }

    /** A verification ticket for an id that may belong to no account (see AuthController.signup). */
    public String generateVerifyTicket(java.util.UUID id) {
        Date now = new Date();
        return Jwts.builder()
                .subject(id.toString())
                .claim("purpose", "verify-email")
                .issuedAt(now)
                .expiration(new Date(now.getTime() + 30 * 60 * 1000))
                .signWith(key)
                .compact();
    }

    /** The user id from a valid email-verification ticket, or null. */
    public java.util.UUID parseVerifyTicket(String ticket) {
        return parseTicket(ticket, "verify-email");
    }

    private java.util.UUID parseTicket(String ticket, String purpose) {
        try {
            Claims c = parse(ticket);
            return purpose.equals(c.get("purpose", String.class)) ? java.util.UUID.fromString(c.getSubject()) : null;
        } catch (RuntimeException e) {
            return null;
        }
    }

    /**
     * Verify the signature + expiry and return the token's claims.
     * Throws a JwtException (unchecked) if the token is invalid or expired.
     */
    public Claims parse(String token) {
        return Jwts.parser()
                .verifyWith(key)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }
}
