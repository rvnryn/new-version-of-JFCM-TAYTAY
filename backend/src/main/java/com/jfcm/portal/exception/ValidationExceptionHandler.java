package com.jfcm.portal.exception;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Turns bean-validation failures into the same `detail` shape used by manual checks,
 * so the frontend can show one consistent error message everywhere.
 */
@RestControllerAdvice
public class ValidationExceptionHandler {

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidation(MethodArgumentNotValidException exception) {
        String detail = exception.getBindingResult().getFieldErrors().stream()
                .map(error -> error.getField() + ": " + error.getDefaultMessage())
                .findFirst()
                .orElse("Invalid request");
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("detail", detail);
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(body);
    }

    /** Manual checks use ResponseStatusException; expose their reason as `detail` too. */
    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, Object>> handleStatus(ResponseStatusException exception) {
        String reason = exception.getReason();
        String detail = reason == null || reason.isBlank()
                ? "Request failed with status " + exception.getStatusCode().value()
                : reason;
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("detail", detail);
        return ResponseEntity.status(exception.getStatusCode()).body(body);
    }
}
