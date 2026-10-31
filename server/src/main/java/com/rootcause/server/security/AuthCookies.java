package com.rootcause.server.security;

import io.jsonwebtoken.Claims;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.Set;

/**
 * The login session lives in a cookie the page's JavaScript can't read
 * (HttpOnly), so even if a script were ever injected into the site it couldn't
 * steal the session. It is only sent to /api, only over HTTPS on a real
 * server (Secure), and never with requests started by another website
 * (SameSite=Strict).
 *
 * Cross-site request forgery: besides SameSite, a request that changes
 * something must also carry the header {@code X-Requested-With: rce}, which
 * other websites can't add (see JwtAuthFilter).
 */
@Component
public class AuthCookies {

    public static final String NAME = "rce_session";
    public static final String CSRF_HEADER = "X-Requested-With";
    public static final String CSRF_VALUE = "rce";
    private static final Set<String> CHANGES = Set.of("POST", "PUT", "PATCH", "DELETE");

    private final JwtService jwt;
    private final boolean localOnly;

    public AuthCookies(JwtService jwt, @Value("${app.public-url}") String publicUrl) {
        this.jwt = jwt;
        this.localOnly = UnsafeSettingsGuard.isLocal(publicUrl);
    }

    /** Signs the browser in: a persistent cookie with "Remember me", otherwise one that ends with the browser. */
    public void signIn(HttpServletRequest request, HttpServletResponse response, String token, boolean remember) {
        ResponseCookie.ResponseCookieBuilder cookie = ResponseCookie.from(NAME, token)
                .httpOnly(true)
                .secure(request.isSecure() || !localOnly)
                .sameSite("Strict")
                .path("/api");
        if (remember) {
            cookie.maxAge(Duration.ofMillis(jwt.getExpirationMs()));
        }
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.build().toString());
    }

    public void signOut(HttpServletRequest request, HttpServletResponse response) {
        response.addHeader(HttpHeaders.SET_COOKIE, ResponseCookie.from(NAME, "")
                .httpOnly(true).secure(request.isSecure() || !localOnly).sameSite("Strict").path("/api")
                .maxAge(0).build().toString());
    }

    /** The session token from the cookie, or null. */
    public static String tokenFrom(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return null;
        }
        for (Cookie c : cookies) {
            if (NAME.equals(c.getName()) && c.getValue() != null && !c.getValue().isBlank()) {
                return c.getValue();
            }
        }
        return null;
    }

    /** May a cookie-signed-in request do this? Changes need the anti-forgery header. */
    public static boolean allowedWithCookie(HttpServletRequest request) {
        return !CHANGES.contains(request.getMethod()) || CSRF_VALUE.equals(request.getHeader(CSRF_HEADER));
    }

    /** Whether the current session was started with "Remember me" (kept when the token is renewed). */
    public boolean remembered(HttpServletRequest request) {
        String token = tokenFrom(request);
        if (token == null) {
            return true;
        }
        try {
            Claims c = jwt.parse(token);
            return !Boolean.FALSE.equals(c.get("rem", Boolean.class));
        } catch (RuntimeException e) {
            return true;
        }
    }
}
