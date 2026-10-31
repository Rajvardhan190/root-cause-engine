package com.rootcause.server.security;

import com.rootcause.server.user.User;
import com.rootcause.server.user.UserRepository;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Runs once per request. If the request carries a valid "Authorization:
 * Bearer &lt;token&gt;" header, it loads the matching user and marks the
 * request authenticated for the rest of the Spring Security chain. If the
 * header is missing or the token is invalid, the request simply continues
 * unauthenticated — SecurityConfig then decides whether that route is
 * allowed.
 */
@Component
public class JwtAuthFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final UserRepository userRepository;

    public JwtAuthFilter(JwtService jwtService, UserRepository userRepository) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
    }

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain
    ) throws ServletException, IOException {

        String token = extractBearerToken(request);
        if (token == null) {
            // The website signs in with an HttpOnly cookie. A change made with it must also carry the
            // anti-forgery header, which another website can't add, so forged requests stay anonymous.
            String fromCookie = AuthCookies.tokenFrom(request);
            if (fromCookie != null && AuthCookies.allowedWithCookie(request)) {
                token = fromCookie;
            }
        }

        if (token != null && SecurityContextHolder.getContext().getAuthentication() == null) {
            try {
                Claims claims = jwtService.parse(token);
                UUID userId = UUID.fromString(claims.getSubject());
                Optional<User> maybeUser = userRepository.findById(userId);
                // A two-step ticket only finishes a login; it is never a login token itself.
                boolean ticket = claims.get("purpose") != null;
                // After "sign out everywhere" (or a password change) older tokens carry an old version.
                Number version = claims.get("tv", Number.class);
                boolean current = maybeUser.isPresent()
                        && (version == null ? 0 : version.intValue()) == maybeUser.get().getTokenVersion();

                if (maybeUser.isPresent() && !ticket && current) {
                    User user = maybeUser.get();
                    var authority = new SimpleGrantedAuthority("ROLE_" + user.getRole().name());
                    var authentication = new UsernamePasswordAuthenticationToken(
                            user, null, List.of(authority));
                    authentication.setDetails(
                            new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(authentication);
                }
            } catch (JwtException | IllegalArgumentException ex) {
                // Invalid/expired/malformed token: leave the request
                // unauthenticated. Do not throw — SecurityConfig handles the
                // 401 for protected routes.
                SecurityContextHolder.clearContext();
            }
        }

        filterChain.doFilter(request, response);
    }

    private String extractBearerToken(HttpServletRequest request) {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            return header.substring(7).trim();
        }
        return null;
    }
}
