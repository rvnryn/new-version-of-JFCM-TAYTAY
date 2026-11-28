package com.jfcm.portal.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.sql.DataSource;
import java.sql.Connection;
import java.util.LinkedHashMap;
import java.util.Map;

@RestController
public class HealthController {

    private final DataSource dataSource;

    public HealthController(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    @GetMapping({"/", "/health", "/api/v1/health"})
    public Map<String, Object> health() {
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("status", "ok");
        response.put("service", "jfcm-portal-backend");

        String database;
        try (Connection connection = dataSource.getConnection()) {
            database = connection.isValid(5) ? "connected" : "disconnected";
        } catch (Exception exception) {
            database = "unavailable";
        }
        response.put("database", database);
        return response;
    }
}
