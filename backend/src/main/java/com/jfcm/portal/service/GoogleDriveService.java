package com.jfcm.portal.service;

import com.jfcm.portal.entity.SharedDriveAccount;
import com.jfcm.portal.repository.SharedDriveAccountRepository;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Server-side Google Drive integration. Several shared Drive accounts can be connected;
 * one is active for new uploads. Metadata in Neon remembers which account owns every file,
 * so libraries can show files from all connected accounts even after switching accounts.
 */
@Service
public class GoogleDriveService {

    private static final Logger log = LoggerFactory.getLogger(GoogleDriveService.class);
    private static final String AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
    private static final String DEFAULT_TOKEN_URL = "https://oauth2.googleapis.com/token";
    private static final String USERINFO_URL = "https://www.googleapis.com/oauth2/v2/userinfo";
    private static final String FOLDER_MIME = "application/vnd.google-apps.folder";
    private static final String DRIVE_SCOPE = "https://www.googleapis.com/auth/drive";
    private static final String SCOPES = DRIVE_SCOPE + " "
            + "https://www.googleapis.com/auth/userinfo.email openid";

    private final SharedDriveAccountRepository accounts;
    private final ObjectMapper mapper = new ObjectMapper();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(20)).build();

    @Value("${app.google-credentials-path:credentials.json}")
    private String credentialsPath;

    @Value("${app.backend-url:http://localhost:8000}")
    private String backendUrl;

    private String clientId;
    private String clientSecret;
    private String tokenUrl = DEFAULT_TOKEN_URL;

    public GoogleDriveService(SharedDriveAccountRepository accounts) {
        this.accounts = accounts;
    }

    @PostConstruct
    void loadCredentials() {
        try {
            Path path = Path.of(credentialsPath);
            if (!Files.exists(path)) {
                // Render mounts Docker Secret Files at /etc/secrets/<filename>.
                Path fileName = path.getFileName();
                if (fileName != null) {
                    Path secretPath = Path.of("/etc/secrets", fileName.toString());
                    if (Files.exists(secretPath)) {
                        path = secretPath;
                    }
                }
            }
            if (!Files.exists(path)) {
                log.warn("Google Drive credentials not found at {}. Drive uploads will fall back to metadata only.", path);
                return;
            }
            JsonNode web = mapper.readTree(Files.readAllBytes(path)).path("web");
            clientId = web.path("client_id").asText(null);
            clientSecret = web.path("client_secret").asText(null);
            String configuredTokenUrl = web.path("token_uri").asText(null);
            if (configuredTokenUrl != null && !configuredTokenUrl.isBlank()) {
                tokenUrl = configuredTokenUrl;
            }
            if (clientId == null || clientSecret == null) {
                log.warn("credentials.json is missing client_id/client_secret; Drive uploads are disabled.");
            }
        } catch (IOException exception) {
            log.warn("Could not read Google Drive credentials: {}", exception.getMessage());
        }
    }

    public boolean isConfigured() {
        return clientId != null && clientSecret != null;
    }

    /** Top-level URL for the consent screen. `state` carries the admin, library and return page. */
    public String authorizationUrl(String library, String state) {
        requireConfigured();
        return AUTH_URL
                + "?client_id=" + encode(clientId)
                + "&redirect_uri=" + encode(callbackUrl(library))
                + "&response_type=code"
                // Google expects %20 between scopes; form-encoded '+' can be treated literally.
                + "&scope=" + encode(SCOPES).replace("+", "%20")
                + "&access_type=offline"
                // Ignore previous grants so Google cannot reuse an email-only authorization.
                + "&include_granted_scopes=false"
                + "&prompt=consent"
                + "&state=" + encode(state);
    }

    private String callbackUrl(String library) {
        return backendUrl.replaceAll("/+$", "") + "/gdrive/" + library + "/auth/callback";
    }

    /** Exchanges the code, saves (or updates) that Drive account, and makes it active. */
    @Transactional
    public void connect(Long userId, String library, String code) {
        requireConfigured();
        try {
            JsonNode response = postForm(tokenUrl, Map.of(
                    "code", code,
                    "client_id", clientId,
                    "client_secret", clientSecret,
                    "redirect_uri", callbackUrl(library),
                    "grant_type", "authorization_code"));

            String accessToken = response.path("access_token").asText(null);
            if (accessToken == null) {
                throw new IllegalStateException("Google did not return an access token");
            }
            String refreshToken = response.path("refresh_token").asText(null);
            String grantedScopes = response.path("scope").asText("");
            long expiresIn = response.path("expires_in").asLong(3600);

            HttpRequest request = HttpRequest.newBuilder(URI.create(USERINFO_URL))
                    .header("Authorization", "Bearer " + accessToken)
                    .GET()
                    .build();
            JsonNode profile = mapper.readTree(http.send(request, HttpResponse.BodyHandlers.ofString()).body());
            String email = profile.path("email").asText(null);
            if (email == null || email.isBlank()) {
                throw new IllegalStateException("Google did not return an email address");
            }

            SharedDriveAccount account = accounts.findByGoogleEmail(email).orElseGet(SharedDriveAccount::new);
            account.setGoogleEmail(email);
            account.setAccessToken(accessToken);
            account.setGrantedScopes(grantedScopes);
            // If Google omits the refresh token on re-consent, keep the stored one.
            if (refreshToken != null && !refreshToken.isBlank()) {
                account.setRefreshToken(refreshToken);
            }
            account.setExpiresAt(Instant.now().plusSeconds(expiresIn));
            account.setActive(true);
            accounts.save(account);

            accounts.findAll().forEach(other -> {
                if (!other.getId().equals(account.getId())) {
                    other.setActive(false);
                }
            });
        } catch (IOException exception) {
            throw new IllegalStateException("Could not complete Google sign-in: " + exception.getMessage(), exception);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Google sign-in was interrupted", exception);
        }
    }

    public Optional<SharedDriveAccount> activeAccount() {
        return accounts.findAllByActiveTrue().stream().findFirst();
    }

    public Optional<SharedDriveAccount> accountFor(String email) {
        return email == null || email.isBlank() ? Optional.empty() : accounts.findByGoogleEmail(email);
    }

    public List<SharedDriveAccount> accounts() {
        return accounts.findAllByOrderByGoogleEmailAsc();
    }

    /** Old grants can carry only email scopes, which makes Drive uploads return 403. */
    public boolean hasDriveScope(SharedDriveAccount account) {
        String scopes = account.getGrantedScopes();
        return scopes != null && scopes.contains(DRIVE_SCOPE);
    }

    @Transactional
    public void activate(Long id) {
        List<SharedDriveAccount> all = accounts.findAll();
        SharedDriveAccount selected = all.stream()
                .filter(account -> id.equals(account.getId()))
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("Drive account not found"));
        all.forEach(account -> account.setActive(account.getId().equals(selected.getId())));
        accounts.saveAll(all);
    }

    @Transactional
    public void disconnect(Long id) {
        accounts.deleteById(id);
        if (accounts.findAllByActiveTrue().isEmpty()) {
            accounts.findAll().stream().findFirst().ifPresent(account -> {
                account.setActive(true);
                accounts.save(account);
            });
        }
    }

    @Transactional
    public void disconnectActive() {
        activeAccount().ifPresent(account -> disconnect(account.getId()));
    }

    /** Returns a usable access token, refreshing it when close to expiry. */
    public String accessToken(SharedDriveAccount account) {
        if (account.getExpiresAt() != null
                && account.getExpiresAt().isAfter(Instant.now().plusSeconds(60))
                && account.getAccessToken() != null) {
            return account.getAccessToken();
        }
        if (account.getRefreshToken() == null || account.getRefreshToken().isBlank()) {
            return account.getAccessToken();
        }
        requireConfigured();
        try {
            JsonNode response = postForm(tokenUrl, Map.of(
                    "client_id", clientId,
                    "client_secret", clientSecret,
                    "refresh_token", account.getRefreshToken(),
                    "grant_type", "refresh_token"));
            String accessToken = response.path("access_token").asText(null);
            if (accessToken == null) {
                throw new IllegalStateException("Google did not return a refreshed access token");
            }
            account.setAccessToken(accessToken);
            account.setExpiresAt(Instant.now().plusSeconds(response.path("expires_in").asLong(3600)));
            accounts.save(account);
            return accessToken;
        } catch (IOException exception) {
            throw new IllegalStateException("Could not refresh Google Drive access: " + exception.getMessage(), exception);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Google Drive refresh was interrupted", exception);
        }
    }

    /** Drive storage quota for the active account. A null limit means unlimited/unknown. */
    public record DriveQuota(Long limit, long usage) {
    }

    public DriveQuota storageQuota(String accessToken) {
        requireConfigured();
        try {
            HttpRequest request = HttpRequest.newBuilder(
                            URI.create("https://www.googleapis.com/drive/v3/about?fields=storageQuota"))
                    .header("Authorization", "Bearer " + accessToken)
                    .GET()
                    .build();
            HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 300) {
                throw new IllegalStateException("Google Drive quota request failed ("
                        + response.statusCode() + "): " + response.body());
            }
            JsonNode quota = mapper.readTree(response.body()).path("storageQuota");
            Long limit = parseLong(quota.path("limit").asText(null));
            long usage = parseLong(quota.path("usage").asText("0"));
            return new DriveQuota(limit, usage);
        } catch (IOException exception) {
            throw new IllegalStateException("Could not read Google Drive storage quota: "
                    + exception.getMessage(), exception);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Google Drive quota request was interrupted", exception);
        }
    }

    private static Long parseLong(String value) {
        if (value == null || value.isBlank()) return null;
        try {
            return Long.parseLong(value);
        } catch (NumberFormatException exception) {
            return null;
        }
    }

    public record DriveFile(String id, String webViewLink) {
    }

    /** A file already sitting in Drive — used when importing an existing library. */
    public record DriveItem(String id, String name, String mimeType, Long size,
                            String createdTime, String description, String webViewLink) {
    }

    /** Lists every non-folder file in a folder, including its subfolders, or in the whole Drive. */
    public List<DriveItem> listFiles(String accessToken, String folderId) {
        requireConfigured();
        if (folderId == null || folderId.isBlank()) {
            return listChildren(accessToken, null, false);
        }

        List<DriveItem> found = new ArrayList<>();
        Deque<String> pending = new ArrayDeque<>();
        Set<String> visited = new HashSet<>();
        pending.add(folderId.trim());
        while (!pending.isEmpty()) {
            String current = pending.removeFirst();
            if (!visited.add(current)) {
                continue;
            }
            for (DriveItem item : listChildren(accessToken, current, true)) {
                if (FOLDER_MIME.equals(item.mimeType())) {
                    pending.addLast(item.id());
                } else {
                    found.add(item);
                }
            }
        }
        return found;
    }

    private List<DriveItem> listChildren(String accessToken, String parentId, boolean includeFolders) {
        List<DriveItem> found = new ArrayList<>();
        String pageToken = null;
        try {
            do {
                StringBuilder query = new StringBuilder("trashed = false");
                if (!includeFolders) {
                    query.append(" and mimeType != '").append(FOLDER_MIME).append("'");
                }
                if (parentId != null && !parentId.isBlank()) {
                    query.append(" and '").append(parentId.replace("'", "\\'")).append("' in parents");
                }
                StringBuilder endpoint = new StringBuilder("https://www.googleapis.com/drive/v3/files")
                        .append("?q=").append(encode(query.toString()))
                        .append("&pageSize=1000")
                        .append("&fields=").append(encode(
                                "nextPageToken,files(id,name,mimeType,size,createdTime,description,webViewLink)"))
                        .append("&supportsAllDrives=true&includeItemsFromAllDrives=true");
                if (pageToken != null && !pageToken.isBlank()) {
                    endpoint.append("&pageToken=").append(encode(pageToken));
                }

                HttpRequest request = HttpRequest.newBuilder(URI.create(endpoint.toString()))
                        .header("Authorization", "Bearer " + accessToken)
                        .GET()
                        .build();
                HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
                if (response.statusCode() >= 300) {
                    throw new IllegalStateException("Google Drive list failed ("
                            + response.statusCode() + "): " + response.body());
                }
                JsonNode root = mapper.readTree(response.body());
                for (JsonNode item : root.path("files")) {
                    found.add(new DriveItem(
                            item.path("id").asText(),
                            item.path("name").asText(),
                            item.path("mimeType").asText(null),
                            parseLong(item.path("size").asText(null)),
                            item.path("createdTime").asText(null),
                            item.path("description").asText(null),
                            item.path("webViewLink").asText(null)));
                }
                pageToken = root.path("nextPageToken").asText(null);
            } while (pageToken != null && !pageToken.isBlank());
            return found;
        } catch (IOException exception) {
            throw new IllegalStateException("Could not list Google Drive files: "
                    + exception.getMessage(), exception);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Google Drive listing was interrupted", exception);
        }
    }

    /** Puts the real bytes into the chosen Drive folder and optionally makes them readable by anyone. */
    public DriveFile uploadFile(String accessToken, String folderId, String name, String mimeType,
                                byte[] bytes, String description, boolean makePublic) {
        requireConfigured();
        String boundary = "----JFCM" + UUID.randomUUID().toString().replace("-", "");
        try {
            ObjectNode metadata = mapper.createObjectNode();
            metadata.put("name", name);
            if (folderId != null && !folderId.isBlank()) {
                metadata.putArray("parents").add(folderId.trim());
            }
            if (description != null && !description.isBlank()) {
                metadata.put("description", description);
            }

            ByteArrayOutputStream body = new ByteArrayOutputStream();
            write(body, "--" + boundary + "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n");
            write(body, mapper.writeValueAsString(metadata));
            write(body, "\r\n--" + boundary + "\r\nContent-Type: "
                    + (mimeType == null || mimeType.isBlank() ? "application/octet-stream" : mimeType) + "\r\n\r\n");
            body.write(bytes);
            write(body, "\r\n--" + boundary + "--\r\n");

            String endpoint = "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart"
                    + "&supportsAllDrives=true&fields=id,name,webViewLink";
            HttpRequest request = HttpRequest.newBuilder(URI.create(endpoint))
                    .header("Authorization", "Bearer " + accessToken)
                    .header("Content-Type", "multipart/related; boundary=\"" + boundary + "\"")
                    .POST(HttpRequest.BodyPublishers.ofByteArray(body.toByteArray()))
                    .build();
            HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 300) {
                throw new IllegalStateException("Google Drive upload failed (" + response.statusCode() + "): "
                        + response.body());
            }
            JsonNode uploaded = mapper.readTree(response.body());
            String fileId = uploaded.path("id").asText();
            String link = uploaded.path("webViewLink").asText(
                    "https://drive.google.com/file/d/" + fileId + "/view");

            if (makePublic) {
                HttpRequest permission = HttpRequest.newBuilder(
                                URI.create("https://www.googleapis.com/drive/v3/files/"
                                        + encode(fileId)
                                        + "/permissions?supportsAllDrives=true&sendNotificationEmails=false"))
                        .header("Authorization", "Bearer " + accessToken)
                        .header("Content-Type", "application/json")
                        .POST(HttpRequest.BodyPublishers.ofString("{\"type\":\"anyone\",\"role\":\"reader\"}"))
                        .build();
                HttpResponse<String> permissionResponse = http.send(permission, HttpResponse.BodyHandlers.ofString());
                if (permissionResponse.statusCode() >= 300) {
                    log.warn("Could not make Drive file {} public: {}", fileId, permissionResponse.body());
                }
            }
            return new DriveFile(fileId, link);
        } catch (IOException exception) {
            throw new IllegalStateException("Could not upload to Google Drive: " + exception.getMessage(), exception);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Google Drive upload was interrupted", exception);
        }
    }

    public void deleteFile(String accessToken, String fileId) {
        requireConfigured();
        try {
            HttpRequest request = HttpRequest.newBuilder(
                            URI.create("https://www.googleapis.com/drive/v3/files/" + encode(fileId)
                                    + "?supportsAllDrives=true"))
                    .header("Authorization", "Bearer " + accessToken)
                    .DELETE()
                    .build();
            HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 300 && response.statusCode() != 404) {
                log.warn("Could not delete Drive file {}: {}", fileId, response.body());
            }
        } catch (IOException exception) {
            throw new IllegalStateException("Could not delete from Google Drive: " + exception.getMessage(), exception);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Google Drive delete was interrupted", exception);
        }
    }

    private void requireConfigured() {
        if (!isConfigured()) {
            throw new IllegalStateException(
                    "Google Drive is not configured. Copy credentials.json into backend/ (see README).");
        }
    }

    private JsonNode postForm(String url, Map<String, String> form) throws IOException, InterruptedException {
        String body = form.entrySet().stream()
                .map(entry -> encode(entry.getKey()) + "=" + encode(entry.getValue()))
                .collect(Collectors.joining("&"));
        HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString(body))
                .build();
        HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() >= 300) {
            throw new IllegalStateException("Google OAuth request failed (" + response.statusCode() + "): "
                    + response.body());
        }
        return mapper.readTree(response.body());
    }

    private static void write(ByteArrayOutputStream stream, String text) throws IOException {
        stream.write(text.getBytes(StandardCharsets.UTF_8));
    }

    private static String encode(String value) {
        return URLEncoder.encode(value == null ? "" : value, StandardCharsets.UTF_8);
    }
}
