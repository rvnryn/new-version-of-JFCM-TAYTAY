package com.jfcm.portal.controller;

import com.jfcm.portal.config.JwtService;
import com.jfcm.portal.entity.SharedDriveAccount;
import com.jfcm.portal.repository.SharedDriveAccountRepository;
import com.jfcm.portal.service.GoogleDriveService;
import com.jfcm.portal.util.AuthContext;
import com.jfcm.portal.util.OldDatabase;
import io.jsonwebtoken.Claims;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/** Connects and manages the shared Google Drive accounts used by every library. */
@RestController
@RequestMapping("/gdrive/{library}/auth")
public class DriveAuthController {

    private static final Set<String> LIBRARIES = Set.of("teaching", "sow1", "sow2");

    private final GoogleDriveService drive;
    private final JwtService jwtService;
    private final SharedDriveAccountRepository accountRepository;

    @Value("${app.frontend-url:http://localhost:3000}")
    private String frontendUrl;

    @Value("${app.old-database-url:}")
    private String oldDatabaseUrl;

    public DriveAuthController(GoogleDriveService drive, JwtService jwtService,
                               SharedDriveAccountRepository accountRepository) {
        this.drive = drive;
        this.jwtService = jwtService;
        this.accountRepository = accountRepository;
    }

    @GetMapping("/start")
    public Map<String, Object> start(
            @PathVariable String library,
            @RequestParam(value = "returnPath", defaultValue = "") String returnPath,
            HttpServletRequest request) {

        requireLibrary(library);
        AuthContext.requireAdmin(request);
        if (!drive.isConfigured()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Google Drive is not configured. Add credentials.json to the backend folder.");
        }

        String state = jwtService.generateOAuthState(AuthContext.userId(request), library, safePath(returnPath));
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("authUrl", drive.authorizationUrl(library, state));
        return response;
    }

    @GetMapping("/callback")
    public ResponseEntity<Void> callback(
            @PathVariable String library,
            @RequestParam(value = "code", required = false) String code,
            @RequestParam(value = "state", required = false) String state,
            @RequestParam(value = "error", required = false) String error) {

        String returnPath = "/";
        try {
            requireLibrary(library);
            if (error != null || code == null || state == null) {
                throw new IllegalArgumentException("Google sign-in was cancelled or denied");
            }
            Claims claims = jwtService.parseToken(state);
            if (!library.equals(claims.get("library", String.class))) {
                throw new IllegalArgumentException("OAuth state does not match this library");
            }
            returnPath = safePath(claims.get("returnPath", String.class));
            drive.connect(Long.valueOf(claims.getSubject()), library, code);
            boolean driveAccess = drive.activeAccount().map(drive::hasDriveScope).orElse(false);
            return driveAccess
                    ? redirect(returnPath, "connected")
                    : redirect(returnPath, "error", "scope");
        } catch (Exception exception) {
            return redirect(returnPath, "error");
        }
    }

    @GetMapping("/status")
    public Map<String, Object> status(@PathVariable String library, HttpServletRequest request) {
        requireLibrary(library);
        AuthContext.userId(request);
        SharedDriveAccount active = drive.activeAccount().orElse(null);
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("connected", active != null);
        response.put("email", active == null ? null : active.getGoogleEmail());
        response.put("configured", drive.isConfigured());
        response.put("hasDriveScope", active != null && drive.hasDriveScope(active));
        response.put("shared", true);
        response.put("accountCount", drive.accounts().size());
        return response;
    }

    @GetMapping("/accounts")
    public List<Map<String, Object>> accounts(@PathVariable String library, HttpServletRequest request) {
        requireLibrary(library);
        AuthContext.requireAdmin(request);
        return drive.accounts().stream().map(account -> {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", account.getId());
            item.put("email", account.getGoogleEmail());
            item.put("active", account.isActive());
            item.put("hasDriveScope", drive.hasDriveScope(account));
            return item;
        }).toList();
    }

    /**
     * One-time migration from the old website's Postgres: copies its Google refresh tokens
     * here so the same Drive accounts work without asking members to sign in again.
     */
    @PostMapping("/accounts/import-old")
    public Map<String, Object> importOldAccounts(
            @PathVariable String library,
            HttpServletRequest request) {
        requireLibrary(library);
        AuthContext.requireAdmin(request);
        if (oldDatabaseUrl == null || oldDatabaseUrl.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "OLD_DATABASE_URL is not configured for the old website database");
        }

        int imported = 0;
        int updated = 0;
        int skipped = 0;
        boolean needActive = drive.activeAccount().isEmpty();
        String sql = "SELECT email, token, refresh_token, scopes FROM user_credentials";

        try (Connection connection = OldDatabase.open(oldDatabaseUrl);
             PreparedStatement statement = connection.prepareStatement(sql);
             ResultSet rows = statement.executeQuery()) {

            while (rows.next()) {
                String email = rows.getString("email");
                String accessToken = rows.getString("token");
                String refreshToken = rows.getString("refresh_token");
                if (email == null || email.isBlank() || accessToken == null || accessToken.isBlank()) {
                    skipped++;
                    continue;
                }
                String normalized = email.trim().toLowerCase(Locale.ROOT);
                SharedDriveAccount account = drive.accountFor(normalized).orElse(null);
                if (account == null) {
                    account = new SharedDriveAccount();
                    account.setGoogleEmail(normalized);
                    account.setActive(needActive);
                    needActive = false;
                    imported++;
                } else {
                    updated++;
                }
                account.setAccessToken(accessToken);
                account.setRefreshToken(refreshToken);
                account.setGrantedScopes(rows.getString("scopes"));
                accountRepository.save(account);
            }
        } catch (Exception exception) {
            // Never echo the connection URL: it contains the old database password.
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                    "Could not read old website Drive accounts. Check OLD_DATABASE_URL and network access.",
                    exception);
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("imported", imported);
        result.put("updated", updated);
        result.put("skipped", skipped);
        return result;
    }

    /** Shows the Drive folder IDs the old website saved for a library. */
    @GetMapping("/old-folders")
    public java.util.Map<String, Object> oldFolders(
            @PathVariable String library,
            HttpServletRequest request) {
        requireLibrary(library);
        AuthContext.requireAdmin(request);
        if (oldDatabaseUrl == null || oldDatabaseUrl.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "OLD_DATABASE_URL is not configured for the old website database");
        }
        List<Map<String, Object>> folders = new java.util.ArrayList<>();
        String sql = "SELECT key, value FROM app_settings WHERE key LIKE ?";
        try (Connection connection = OldDatabase.open(oldDatabaseUrl);
             PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setString(1, library + "_folder%");
            try (ResultSet rows = statement.executeQuery()) {
                while (rows.next()) {
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("key", rows.getString("key"));
                    row.put("value", rows.getString("value"));
                    folders.add(row);
                }
            }
        } catch (Exception exception) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                    "Could not read the old website's folder settings. Check OLD_DATABASE_URL.", exception);
        }
        return Map.of("folders", folders);
    }

    @PostMapping("/accounts/{id}/activate")
    public ResponseEntity<?> activate(
            @PathVariable String library,
            @PathVariable Long id,
            HttpServletRequest request) {
        requireLibrary(library);
        AuthContext.requireAdmin(request);
        try {
            drive.activate(id);
            return ResponseEntity.ok().build();
        } catch (IllegalStateException exception) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, exception.getMessage());
        }
    }

    @DeleteMapping("/accounts/{id}")
    public ResponseEntity<?> disconnectAccount(
            @PathVariable String library,
            @PathVariable Long id,
            HttpServletRequest request) {
        requireLibrary(library);
        AuthContext.requireAdmin(request);
        drive.disconnect(id);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/quota")
    public Map<String, Object> quota(@PathVariable String library, HttpServletRequest request) {
        requireLibrary(library);
        AuthContext.requireAdmin(request);
        SharedDriveAccount active = drive.activeAccount()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT,
                        "Google Drive is not connected"));
        GoogleDriveService.DriveQuota quota = drive.storageQuota(drive.accessToken(active));
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("limit", quota.limit());
        response.put("usage", quota.usage());
        response.put("email", active.getGoogleEmail());
        return response;
    }

    @DeleteMapping("/disconnect")
    public ResponseEntity<?> disconnect(@PathVariable String library, HttpServletRequest request) {
        requireLibrary(library);
        AuthContext.requireAdmin(request);
        drive.disconnectActive();
        return ResponseEntity.ok().build();
    }

    private ResponseEntity<Void> redirect(String returnPath, String status) {
        return redirect(returnPath, status, null);
    }

    private ResponseEntity<Void> redirect(String returnPath, String status, String reason) {
        String base = frontendUrl.replaceAll("/+$", "");
        String separator = returnPath.contains("?") ? "&" : "?";
        String location = base + returnPath + separator + "drive=" + status
                + (reason == null ? "" : "&reason=" + reason);
        return ResponseEntity.status(HttpStatus.FOUND)
                .header(HttpHeaders.LOCATION, location)
                .build();
    }

    private String safePath(String path) {
        // Only portal feature pages are valid post-login destinations.
        if (path == null || !(path.equals("/") || path.startsWith("/features/"))
                || path.startsWith("//") || path.contains("://")) {
            return "/features/dashboard";
        }
        return path;
    }

    private void requireLibrary(String library) {
        if (!LIBRARIES.contains(library)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown library: " + library);
        }
    }
}
