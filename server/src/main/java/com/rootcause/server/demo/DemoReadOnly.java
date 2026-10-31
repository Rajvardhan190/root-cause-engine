package com.rootcause.server.demo;

import com.rootcause.server.user.User;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.util.Set;

/**
 * Keeps the demo company as it is: while signed in as the demo account,
 * anything that would change data (POST, PUT, PATCH, DELETE) is refused with
 * a friendly 403, except signing in and out. Looking around is always fine.
 */
@Configuration
public class DemoReadOnly implements WebMvcConfigurer {

    private static final Set<String> CHANGES = Set.of("POST", "PUT", "PATCH", "DELETE");

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new HandlerInterceptor() {
            @Override
            public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler)
                    throws Exception {
                if (!CHANGES.contains(request.getMethod()) || request.getRequestURI().startsWith("/api/auth/")) {
                    return true;
                }
                Authentication auth = SecurityContextHolder.getContext().getAuthentication();
                if (auth == null || !(auth.getPrincipal() instanceof User user)
                        || !DemoWorkspace.EMAIL.equalsIgnoreCase(user.getEmail())) {
                    return true;
                }
                response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                response.setContentType("application/json");
                response.setCharacterEncoding("UTF-8");
                response.getWriter().write("{\"code\":\"demo_read_only\",\"message\":\"This is the demo company, so "
                        + "changes are switched off. Start your own free trial to add your websites and apps.\"}");
                return false;
            }
        }).addPathPatterns("/api/**");
    }
}
