package com.jfcm.portal.config;

import io.jsonwebtoken.Claims;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import java.io.IOException;
import java.util.Set;

/**
 * Validates the Bearer token sent by the frontend's Axios interceptor.
 * Public routes are deliberately minimal: health checks and login only.
 */
@Component
public class AuthInterceptor implements HandlerInterceptor {

    public static final String USER_ID = "auth.userId";
    public static final String ROLE = "auth.role";

    private static final Set<String> PUBLIC_PATHS = Set.of(
            "/", "/health", "/api/v1/health", "/auth/login", "/error");

    private final JwtService jwtService;

    public AuthInterceptor(JwtService jwtService) {
        this.jwtService = jwtService;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler)
            throws IOException {
        // Google redirects the browser to the callback with no Authorization header,
        // so it must be public; the signed OAuth state still validates the request.
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())
                || PUBLIC_PATHS.contains(request.getRequestURI())
                || request.getRequestURI().endsWith("/auth/callback")
                || request.getRequestURI().startsWith("/uploads/")) {
            return true;
        }

        String header = request.getHeader("Authorization");
        if (header == null || !header.startsWith("Bearer ") || header.length() < 8) {
            return unauthorized(response);
        }

        try {
            Claims claims = jwtService.parseToken(header.substring(7));
            request.setAttribute(USER_ID, Long.valueOf(claims.getSubject()));
            request.setAttribute(ROLE, String.valueOf(claims.get("role")));
            return true;
        } catch (Exception exception) {
            return unauthorized(response);
        }
    }

    private boolean unauthorized(HttpServletResponse response) throws IOException {
        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        response.setContentType("application/json");
        response.getWriter().write("{\"detail\":\"Unauthorized\"}");
        return false;
    }
}
