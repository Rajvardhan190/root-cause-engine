package com.rootcause.server.web;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy;
import org.springframework.security.web.header.writers.StaticHeadersWriter;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.ViewControllerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.resource.PathResourceResolver;

import java.io.IOException;
import java.time.Duration;

/**
 * Serves the built website from this server when WEBSITE_DIR is set, so a
 * host only has to run one program and the login cookie stays on one address.
 * Everything under /api is untouched and keeps its own rules (SecurityConfig).
 */
@Configuration
@ConditionalOnExpression("!'${app.website.dir:}'.isBlank()")
public class WebsiteConfig implements WebMvcConfigurer {

    /** The same policy as the website's public/_headers file. */
    static final String CONTENT_POLICY = "default-src 'self'; script-src 'self' https://checkout.razorpay.com; "
            + "frame-src https://api.razorpay.com https://checkout.razorpay.com; "
            + "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
            + "font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; "
            + "connect-src 'self' https://lumberjack.razorpay.com; object-src 'none'; base-uri 'self'; "
            + "form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests";

    private final String location;

    public WebsiteConfig(@Value("${app.website.dir}") String dir) {
        this.location = "file:" + dir.trim().replace('\\', '/').replaceAll("/+$", "") + "/";
    }

    /** The website's files are public; the API's rules apply to /api only. */
    @Bean
    @Order(1)
    public SecurityFilterChain websiteFilterChain(HttpSecurity http) throws Exception {
        return http
                .securityMatcher(r -> !isApi(r.getRequestURI().substring(r.getContextPath().length())))
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .headers(h -> h
                        .cacheControl(c -> c.disable()) // set per file below
                        .contentSecurityPolicy(csp -> csp.policyDirectives(CONTENT_POLICY))
                        .referrerPolicy(r -> r.policy(ReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN))
                        .httpStrictTransportSecurity(s -> s.includeSubDomains(true).maxAgeInSeconds(31_536_000))
                        .addHeaderWriter(new StaticHeadersWriter("Permissions-Policy",
                                "camera=(), microphone=(), geolocation=(), payment=(self \"https://api.razorpay.com\")"))
                        .addHeaderWriter(new StaticHeadersWriter("Cross-Origin-Opener-Policy",
                                "same-origin-allow-popups")))
                .authorizeHttpRequests(a -> a.anyRequest().permitAll())
                .build();
    }

    @Override
    public void addViewControllers(ViewControllerRegistry registry) {
        registry.addViewController("/").setViewName("forward:/index.html");
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        // Built files have a fingerprint in their name, so they never change.
        registry.addResourceHandler("/assets/**").addResourceLocations(location + "assets/")
                .setCacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable());
        // Pages are always sent in full. Hosts can give every file in an image the same fixed date, so
        // comparing dates would tell returning visitors that an updated page has not changed.
        registry.addResourceHandler("/**").addResourceLocations(location)
                .setCacheControl(CacheControl.noCache())
                .setUseLastModified(false)
                .resourceChain(false)
                .addResolver(new PageResolver());
    }

    /** A page address such as /pricing has no file of its own: the website's index.html draws it. */
    private static final class PageResolver extends PathResourceResolver {
        @Override
        protected Resource getResource(String path, Resource location) throws IOException {
            Resource file = super.getResource(path, location);
            if (file != null || isApi("/" + path) || path.substring(path.lastIndexOf('/') + 1).contains(".")) {
                return file;
            }
            return super.getResource("index.html", location);
        }
    }

    static boolean isApi(String path) {
        return path.equals("/api") || path.startsWith("/api/");
    }
}
