package com.rootcause.server.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.List;

/**
 * Central Spring Security setup.
 *
 * - Stateless: no server-side session; every request authenticates from its
 *   JWT (via {@link JwtAuthFilter}).
 * - Passwords are hashed with BCrypt.
 * - The signup and login endpoints are public; everything else under /api
 *   requires a valid token.
 * - CORS is opened to the frontend dev origin(s) from configuration so the
 *   Vite app (http://localhost:5173) can call this API from the browser.
 */
@Configuration
public class SecurityConfig {

    private final JwtAuthFilter jwtAuthFilter;
    private final List<String> allowedOrigins;

    public SecurityConfig(
            JwtAuthFilter jwtAuthFilter,
            @Value("${app.cors.allowed-origins}") String allowedOrigins
    ) {
        this.jwtAuthFilter = jwtAuthFilter;
        this.allowedOrigins = Arrays.stream(allowedOrigins.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
    }

    /**
     * BCrypt with cost 12 (4,096 rounds; the default 10 is 1,024): each guess against a stolen
     * password hash costs an attacker about 4 times more, while a login still takes a fraction of a
     * second. Older cost-10 hashes keep working and are upgraded at the next login (AuthService).
     */
    public static final int BCRYPT_COST = 12;

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(BCRYPT_COST);
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                // No CSRF tokens needed: the API is stateless and token-based,
                // not cookie-session based.
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                // Security headers on every API answer. The API only returns data, so it may load
                // nothing and may not be shown inside any page. HTTPS-only (HSTS) is sent over HTTPS.
                .headers(h -> h
                        .contentSecurityPolicy(csp -> csp.policyDirectives(
                                "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"))
                        .referrerPolicy(r -> r.policy(
                                org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter
                                        .ReferrerPolicy.NO_REFERRER))
                        .httpStrictTransportSecurity(hsts -> hsts.includeSubDomains(true).maxAgeInSeconds(31_536_000))
                        .addHeaderWriter(new org.springframework.security.web.header.writers.StaticHeadersWriter(
                                "Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()"))
                        .addHeaderWriter(new org.springframework.security.web.header.writers.StaticHeadersWriter(
                                "Cross-Origin-Resource-Policy", "same-site")))
                .authorizeHttpRequests(auth -> auth
                        // Spring's own error page must be reachable, or every error (a bad request, a
                        // server problem) would be hidden behind a misleading 401 "not logged in".
                        .dispatcherTypeMatchers(jakarta.servlet.DispatcherType.ERROR).permitAll()
                        .requestMatchers("/error").permitAll()
                        .requestMatchers(
                                "/api/auth/signup",
                                "/api/auth/login",
                                "/api/auth/login/two-step",
                                "/api/auth/forgot-password",
                                "/api/auth/reset-password",
                                // Confirming a new account's email (the ticket inside proves who it is).
                                "/api/auth/verify-email",
                                "/api/auth/verify-email/resend",
                                // "Explore the live demo": signs in to the read-only demo company.
                                "/api/auth/demo",
                                // Signing out only removes the session cookie.
                                "/api/auth/logout"
                        ).permitAll()
                        .requestMatchers("/api/health").permitAll()
                        // Public marketing data for the Pricing page.
                        .requestMatchers(HttpMethod.GET, "/api/plans").permitAll()
                        // Public status pages: safe, read-only data anyone with the link may see.
                        .requestMatchers(HttpMethod.GET, "/api/public/**").permitAll()
                        // Connected apps push data here; the X-Api-Key header
                        // is the credential (checked inside IngestController).
                        .requestMatchers(HttpMethod.POST, "/api/ingest").permitAll()
                        // Razorpay's server calls this; its HMAC signature is the credential (PaymentController).
                        .requestMatchers(HttpMethod.POST, "/api/payments/webhook").permitAll()
                        // The admin console: administrators only, enforced here on the server.
                        .requestMatchers("/api/admin/**").hasRole("ADMIN")
                        .anyRequest().authenticated()
                )
                // Return a plain 401 for unauthenticated access to a
                // protected route, rather than redirecting to a login page.
                .exceptionHandling(ex -> ex.authenticationEntryPoint(
                        new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
                .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(allowedOrigins);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("Authorization", "Content-Type", AuthCookies.CSRF_HEADER));
        config.setAllowCredentials(true);

        // The ingest endpoint is called by other people's websites (any origin).
        // That's safe: it uses an API key header, not cookies/credentials.
        CorsConfiguration ingest = new CorsConfiguration();
        ingest.setAllowedOriginPatterns(List.of("*"));
        ingest.setAllowedMethods(List.of("POST", "OPTIONS"));
        ingest.setAllowedHeaders(List.of("X-Api-Key", "Content-Type"));
        ingest.setAllowCredentials(false);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/ingest", ingest);
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}
