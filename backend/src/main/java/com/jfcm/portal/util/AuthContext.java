package com.jfcm.portal.util;

import com.jfcm.portal.config.AuthInterceptor;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public final class AuthContext {

    private AuthContext() {
    }

    public static Long userId(HttpServletRequest request) {
        Object value = request.getAttribute(AuthInterceptor.USER_ID);
        if (value instanceof Long id) {
            return id;
        }
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unauthorized");
    }

    public static String role(HttpServletRequest request) {
        Object value = request.getAttribute(AuthInterceptor.ROLE);
        return value instanceof String text ? text : "user";
    }

    public static void requireAdmin(HttpServletRequest request) {
        if (!"admin".equalsIgnoreCase(role(request))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Administrator access required");
        }
    }
}
