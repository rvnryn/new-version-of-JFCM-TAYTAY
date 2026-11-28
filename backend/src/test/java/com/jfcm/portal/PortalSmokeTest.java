package com.jfcm.portal;

import com.jfcm.portal.entity.AppUser;
import com.jfcm.portal.entity.MaterialFile;
import com.jfcm.portal.entity.SharedDriveAccount;
import com.jfcm.portal.entity.TalkVideo;
import com.jfcm.portal.repository.AppUserRepository;
import com.jfcm.portal.repository.MaterialFileRepository;
import com.jfcm.portal.repository.SharedDriveAccountRepository;
import com.jfcm.portal.repository.TalkVideoRepository;
import com.jfcm.portal.service.GoogleDriveService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClient.RequestBodySpec;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "DATABASE_URL=",
        "spring.datasource.url=jdbc:h2:mem:jfcm;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.username=sa",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "jwt.secret=test-only-secret-key-at-least-thirty-two-characters",
        "app.seed-sample-data=true"
})
class PortalSmokeTest {

    @LocalServerPort
    private int port;

    @Autowired
    private org.springframework.context.ApplicationContext context;

    @Autowired
    private AppUserRepository users;

    @Autowired
    private MaterialFileRepository materials;

    @Autowired
    private TalkVideoRepository talks;

    @Autowired
    private SharedDriveAccountRepository driveAccounts;

    @Autowired
    private GoogleDriveService drive;

    private record Response(int status, String body) {
    }

    private RestClient client() {
        return RestClient.create("http://localhost:" + port);
    }

    private Response request(HttpMethod method, String uri, Object body, String token) {
        RequestBodySpec spec = client().method(method).uri(uri);
        if (body != null) {
            spec.contentType(MediaType.APPLICATION_JSON).body(body);
        }
        if (token != null) {
            spec.headers(headers -> headers.setBearerAuth(token));
        }
        return spec.exchange((httpRequest, httpResponse) -> new Response(
                httpResponse.getStatusCode().value(),
                new String(httpResponse.getBody().readAllBytes(), StandardCharsets.UTF_8)));
    }

    private String loginToken() {
        Map<?, ?> login = client().post()
                .uri("/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("identifier", "admin@jfcm.local", "password", "Admin@12345"))
                .retrieve()
                .body(Map.class);
        assertNotNull(login);
        String token = (String) login.get("access_token");
        assertNotNull(token);
        return token;
    }

    private List<String> materialIds(String token, String status) {
        Map<?, ?> response = client().get()
                .uri(uri -> uri.path("/gdrive/teaching/list-files")
                        .queryParam("status", status)
                        .build())
                .headers(headers -> headers.setBearerAuth(token))
                .retrieve()
                .body(Map.class);
        assertNotNull(response);
        return ((List<?>) response.get("files")).stream()
                .map(file -> (String) ((Map<?, ?>) file).get("id"))
                .toList();
    }

    private List<Long> talkIds(String token, String status) {
        Map<?, ?> response = client().get()
                .uri(uri -> uri.path("/api/jfcm-talks/videos")
                        .queryParam("status", status)
                        .build())
                .headers(headers -> headers.setBearerAuth(token))
                .retrieve()
                .body(Map.class);
        assertNotNull(response);
        return ((List<?>) response.get("videos")).stream()
                .map(video -> ((Number) ((Map<?, ?>) video).get("id")).longValue())
                .toList();
    }

    @Test
    void healthLoginAndLiveFeedEndpointsWork() {
        assertNotNull(context);

        Map<?, ?> health = client().get().uri("/health").retrieve().body(Map.class);
        assertNotNull(health);
        assertEquals("ok", health.get("status"));

        Map<?, ?> login = client().post()
                .uri("/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("identifier", "admin@jfcm.local", "password", "Admin@12345"))
                .retrieve()
                .body(Map.class);
        assertNotNull(login);
        String token = (String) login.get("access_token");
        assertNotNull(token);

        Map<?, ?> me = client().get()
                .uri("/auth/me")
                .headers(headers -> headers.setBearerAuth(token))
                .retrieve()
                .body(Map.class);
        assertNotNull(me);
        assertEquals("admin@jfcm.local", me.get("email"));
        assertEquals("admin", me.get("role"));

        Map<?, ?> files = client().get()
                .uri("/gdrive/teaching/list-files")
                .headers(headers -> headers.setBearerAuth(token))
                .retrieve()
                .body(Map.class);
        assertNotNull(files);
        assertTrue(((List<?>) files.get("files")).size() > 0);

        Map<?, ?> talks = client().get()
                .uri("/api/jfcm-talks/videos")
                .headers(headers -> headers.setBearerAuth(token))
                .retrieve()
                .body(Map.class);
        assertNotNull(talks);
        assertEquals(1, talks.get("count"));

        List<?> users = client().get()
                .uri("/users/")
                .headers(headers -> headers.setBearerAuth(token))
                .retrieve()
                .body(List.class);
        assertNotNull(users);
    }

    @Test
    void materialsCanBeArchivedAndRestored() {
        String token = loginToken();
        MaterialFile sample = new MaterialFile();
        sample.setLibrary("teaching");
        sample.setFileId("archive-test-" + UUID.randomUUID());
        sample.setName("Archive test.pdf");
        sample.setDescription("Title: Archive test | Category: General");
        sample.setCreatedAt(Instant.now());
        materials.save(sample);

        try {
            client().method(HttpMethod.PATCH)
                    .uri("/gdrive/teaching/archive-file/" + sample.getFileId())
                    .headers(headers -> headers.setBearerAuth(token))
                    .retrieve()
                    .toBodilessEntity();

            assertTrue(materialIds(token, "archived").contains(sample.getFileId()));
            assertFalse(materialIds(token, "active").contains(sample.getFileId()));

            client().method(HttpMethod.PATCH)
                    .uri("/gdrive/teaching/restore-file/" + sample.getFileId())
                    .headers(headers -> headers.setBearerAuth(token))
                    .retrieve()
                    .toBodilessEntity();

            assertTrue(materialIds(token, "active").contains(sample.getFileId()));
            assertFalse(materialIds(token, "archived").contains(sample.getFileId()));
        } finally {
            materials.deleteById(sample.getId());
        }
    }

    @Test
    void talksCanBeArchivedAndRestored() {
        String token = loginToken();
        TalkVideo sample = new TalkVideo();
        sample.setTitle("Archive test talk");
        sample.setYoutubeVideoId("archivetest1");
        sample.setYoutubeLink("https://www.youtube.com/watch?v=archivetest1");
        sample.setTopic("General");
        sample.setStatus("active");
        sample.setViews(0);
        sample.setUploadedAt(Instant.now());
        talks.save(sample);

        try {
            client().delete()
                    .uri("/api/jfcm-talks/videos/" + sample.getId())
                    .headers(headers -> headers.setBearerAuth(token))
                    .retrieve()
                    .toBodilessEntity();

            assertTrue(talkIds(token, "archived").contains(sample.getId()));
            assertFalse(talkIds(token, "active").contains(sample.getId()));

            client().method(HttpMethod.PATCH)
                    .uri("/api/jfcm-talks/videos/" + sample.getId() + "/restore")
                    .headers(headers -> headers.setBearerAuth(token))
                    .retrieve()
                    .toBodilessEntity();

            assertTrue(talkIds(token, "active").contains(sample.getId()));
            assertFalse(talkIds(token, "archived").contains(sample.getId()));
        } finally {
            talks.deleteById(sample.getId());
        }
    }

    @Test
    void multipleSharedDriveAccountsCanBeManaged() {
        SharedDriveAccount first = new SharedDriveAccount();
        first.setGoogleEmail("drive-one@jfcm.local");
        first.setAccessToken("test-token-1");
        first.setGrantedScopes("https://www.googleapis.com/auth/drive");
        first.setActive(true);
        SharedDriveAccount second = new SharedDriveAccount();
        second.setGoogleEmail("drive-two@jfcm.local");
        second.setAccessToken("test-token-2");
        second.setGrantedScopes("https://www.googleapis.com/auth/drive");
        driveAccounts.saveAll(List.of(first, second));

        try {
            assertEquals("drive-one@jfcm.local", drive.activeAccount().orElseThrow().getGoogleEmail());

            drive.activate(second.getId());
            assertEquals("drive-two@jfcm.local", drive.activeAccount().orElseThrow().getGoogleEmail());
            assertEquals(2, drive.accounts().size());

            assertTrue(drive.accountFor("drive-one@jfcm.local").isPresent());
            assertTrue(drive.accountFor("drive-two@jfcm.local").isPresent());
        } finally {
            driveAccounts.deleteAllById(List.of(first.getId(), second.getId()));
        }
    }

    @Test
    void protectedRoutesRejectMissingToken() {
        int status = client().get()
                .uri("/gdrive/sow1/list-files")
                .exchange((request, response) -> response.getStatusCode().value());
        assertEquals(401, status);
    }

    @Test
    void invalidAuthRequestsReturnValidationDetails() {
        Response blankPassword = request(HttpMethod.POST, "/auth/login",
                Map.of("identifier", "admin@jfcm.local", "password", ""), null);
        assertEquals(400, blankPassword.status());
        assertTrue(blankPassword.body().contains("detail"));

        Response longIdentifier = request(HttpMethod.POST, "/auth/login",
                Map.of("identifier", "x".repeat(191), "password", "Admin@12345"), null);
        assertEquals(400, longIdentifier.status());

        String token = loginToken();
        Response weakPassword = request(HttpMethod.POST, "/auth/change-password",
                Map.of("current_password", "Admin@12345", "new_password", "weakpass"), token);
        assertEquals(400, weakPassword.status());

        Response samePassword = request(HttpMethod.POST, "/auth/change-password",
                Map.of("current_password", "Admin@12345", "new_password", "Admin@12345"), token);
        assertEquals(400, samePassword.status());
        assertTrue(samePassword.body().contains("different"));
    }

    @Test
    void invalidProfileAndUserRequestsAreRejected() {
        String token = loginToken();

        Response badUsername = request(HttpMethod.PATCH, "/auth/me",
                Map.of("full_name", "Test User", "email", "test@example.com", "username", "ab"), token);
        assertEquals(400, badUsername.status());
        assertTrue(badUsername.body().contains("username"));

        Response badRole = request(HttpMethod.POST, "/users/",
                Map.of("full_name", "Test User", "username", "validationuser",
                        "email", "validation@example.com", "password", "Valid@12345", "role", "superuser"), token);
        assertEquals(400, badRole.status());

        Response weakPassword = request(HttpMethod.POST, "/users/",
                Map.of("full_name", "Test User", "username", "validationuser",
                        "email", "validation@example.com", "password", "password", "role", "user"), token);
        assertEquals(400, weakPassword.status());
    }

    @Test
    void usersCanBePermanentlyDeletedByAdminsOnly() {
        String adminToken = loginToken();
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String email = "delete-" + suffix + "@example.com";

        Response created = request(HttpMethod.POST, "/users/", Map.of(
                "full_name", "Delete Test",
                "username", "delete" + suffix,
                "email", email,
                "password", "Delete@12345",
                "role", "user"), adminToken);
        assertEquals(201, created.status());

        AppUser user = users.findByEmailIgnoreCase(email).orElseThrow();
        Map<?, ?> memberLogin = client().post()
                .uri("/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("identifier", email, "password", "Delete@12345"))
                .retrieve()
                .body(Map.class);
        assertNotNull(memberLogin);
        String memberToken = (String) memberLogin.get("access_token");

        assertEquals(403, request(HttpMethod.DELETE, "/users/" + user.getId(), null, memberToken).status());

        AppUser self = users.findByEmailIgnoreCase("admin@jfcm.local").orElseThrow();
        assertEquals(400, request(HttpMethod.DELETE, "/users/" + self.getId(), null, adminToken).status());

        assertEquals(204, request(HttpMethod.DELETE, "/users/" + user.getId(), null, adminToken).status());
        assertTrue(users.findById(user.getId()).isEmpty());
    }

    @Test
    void adminCannotArchiveOwnAccount() {
        String token = loginToken();
        AppUser self = users.findByEmailIgnoreCase("admin@jfcm.local").orElseThrow();

        Response archive = request(HttpMethod.PATCH,
                "/users/" + self.getId() + "/archive", null, token);
        assertEquals(400, archive.status());
        assertTrue(archive.body().contains("own account"));

        Response restore = request(HttpMethod.PATCH,
                "/users/" + self.getId() + "/restore", null, token);
        assertEquals(400, restore.status());
        assertTrue(users.findById(self.getId()).orElseThrow().isActive());
    }

    @Test
    void lastActiveAdminCannotBePermanentlyDeleted() {
        String adminToken = loginToken();
        AppUser seedAdmin = users.findByEmailIgnoreCase("admin@jfcm.local").orElseThrow();
        String suffix = UUID.randomUUID().toString().substring(0, 8);

        Response created = request(HttpMethod.POST, "/users/", Map.of(
                "full_name", "Second Admin",
                "username", "admin" + suffix,
                "email", "admin-" + suffix + "@example.com",
                "password", "Admin@12345",
                "role", "admin"), adminToken);
        assertEquals(201, created.status());
        AppUser secondAdmin = users.findByEmailIgnoreCase("admin-" + suffix + "@example.com").orElseThrow();
        Map<?, ?> secondLogin = client().post()
                .uri("/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("identifier", "admin-" + suffix + "@example.com", "password", "Admin@12345"))
                .retrieve()
                .body(Map.class);
        assertNotNull(secondLogin);
        String secondToken = (String) secondLogin.get("access_token");

        // The second admin archives the seed admin, leaving the seed admin as the only
        // (inactive) administrator. Its still-valid token must not be able to delete the
        // remaining active administrator.
        assertEquals(200, request(HttpMethod.PATCH,
                "/users/" + seedAdmin.getId() + "/archive", null, secondToken).status());
        try {
            Response blocked = request(HttpMethod.DELETE,
                    "/users/" + secondAdmin.getId(), null, adminToken);
            assertEquals(409, blocked.status());
            assertTrue(blocked.body().contains("administrator"));
        } finally {
            request(HttpMethod.PATCH, "/users/" + seedAdmin.getId() + "/restore", null, secondToken);
            request(HttpMethod.DELETE, "/users/" + secondAdmin.getId(), null, adminToken);
        }
    }

    @Test
    void talkValidationRejectsInvalidLinksAndFields() {
        String token = loginToken();

        Response blankLink = request(HttpMethod.POST, "/api/jfcm-talks/validate-youtube",
                Map.of("youtubeLink", ""), token);
        assertEquals(400, blankLink.status());

        Response wrongHost = request(HttpMethod.POST, "/api/jfcm-talks/validate-youtube",
                Map.of("youtubeLink", "https://example.com/watch?v=abcdefghijk"), token);
        assertEquals(200, wrongHost.status());
        assertTrue(wrongHost.body().contains("\"valid\":false"));

        Response validLink = request(HttpMethod.POST, "/api/jfcm-talks/validate-youtube",
                Map.of("youtubeLink", "https://youtu.be/abcdefghijk"), token);
        assertEquals(200, validLink.status());
        assertTrue(validLink.body().contains("abcdefghijk"));

        Response badUpload = request(HttpMethod.POST, "/api/jfcm-talks/upload/youtube",
                Map.of("title", "Validation talk", "youtubeLink", "https://example.com/watch?v=abcdefghijk",
                        "topic", "General"), token);
        assertEquals(400, badUpload.status());
    }

    @Test
    void invalidStatusFiltersAreRejected() {
        String token = loginToken();
        assertEquals(400, request(HttpMethod.GET,
                "/gdrive/teaching/list-files?status=bogus", null, token).status());
        assertEquals(400, request(HttpMethod.GET,
                "/api/jfcm-talks/videos?status=bogus", null, token).status());
    }

    @Test
    void uploadValidationRejectsBadFilesAndFolderIds() {
        String token = loginToken();

        Response badExtension = uploadWithFolderId(token, "notes.exe", "validFolder123");
        assertEquals(400, badExtension.status());
        assertTrue(badExtension.body().contains("Unsupported file type"));

        Response badFolder = uploadWithFolderId(token, "notes.pdf", "bad");
        assertEquals(400, badFolder.status());
        assertTrue(badFolder.body().contains("folder ID"));
    }

    @Test
    void talksCanBeBulkImportedFromPastedLinks() {
        String token = loginToken();
        String lines = "Imported talk | https://www.youtube.com/watch?v=importtest1\n"
                + "https://youtu.be/importtest2\n"
                + "not a link\n"
                + "Imported talk | https://www.youtube.com/watch?v=importtest1";

        Response response = request(HttpMethod.POST, "/api/jfcm-talks/videos/import",
                Map.of("lines", lines, "topic", "General"), token);
        assertEquals(200, response.status());
        assertTrue(response.body().contains("\"imported\":2"));
        assertTrue(response.body().contains("\"skipped\":2"));

        try {
            assertTrue(talks.findByYoutubeVideoId("importtest1").isPresent());
            assertTrue(talks.findByYoutubeVideoId("importtest2").isPresent());
            assertEquals("Imported talk", talks.findByYoutubeVideoId("importtest1").orElseThrow().getTitle());
        } finally {
            talks.findByYoutubeVideoId("importtest1").ifPresent(talks::delete);
            talks.findByYoutubeVideoId("importtest2").ifPresent(talks::delete);
        }
    }

    private Response uploadWithFolderId(String token, String filename, String folderId) {
        ByteArrayResource file = new ByteArrayResource("validation".getBytes(StandardCharsets.UTF_8)) {
            @Override
            public String getFilename() {
                return filename;
            }
        };
        MultiValueMap<String, Object> parts = new LinkedMultiValueMap<>();
        parts.add("file", file);
        parts.add("title", "Validation test");
        parts.add("category", "General");
        parts.add("folder_id", folderId);
        return client().method(HttpMethod.POST)
                .uri("/gdrive/teaching/upload")
                .contentType(MediaType.MULTIPART_FORM_DATA)
                .headers(headers -> headers.setBearerAuth(token))
                .body(parts)
                .exchange((httpRequest, httpResponse) -> new Response(
                        httpResponse.getStatusCode().value(),
                        new String(httpResponse.getBody().readAllBytes(), StandardCharsets.UTF_8)));
    }
}
