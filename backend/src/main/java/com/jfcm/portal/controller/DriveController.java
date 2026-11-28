package com.jfcm.portal.controller;

import com.jfcm.portal.dto.FileListResponse;
import com.jfcm.portal.dto.MaterialResponse;
import com.jfcm.portal.entity.MaterialFile;
import com.jfcm.portal.entity.SharedDriveAccount;
import com.jfcm.portal.repository.MaterialFileRepository;
import com.jfcm.portal.service.GoogleDriveService;
import com.jfcm.portal.util.AuthContext;
import com.jfcm.portal.util.OldDatabase;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.springframework.beans.factory.annotation.Value;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Google Drive is the file store. Neon keeps the metadata that powers the library
 * pages and the dashboard's recently-added feed. When the shared Drive account is
 * connected, uploaded bytes are written into the chosen folder via the Drive API.
 */
@RestController
public class DriveController {

    private static final Logger log = LoggerFactory.getLogger(DriveController.class);
    private static final Set<String> LIBRARIES = Set.of("teaching", "sow1", "sow2");
    private static final Pattern FOLDER_ID = Pattern.compile("^[A-Za-z0-9_-]{10,100}$");
    private static final long MAX_FILE_BYTES = 25L * 1024 * 1024;
    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(
            "pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx", "txt", "csv",
            "png", "jpg", "jpeg", "gif", "webp", "mp3", "mp4", "zip");

    private final MaterialFileRepository materials;
    private final GoogleDriveService drive;

    @Value("${app.old-database-url:}")
    private String oldDatabaseUrl;

    public DriveController(MaterialFileRepository materials, GoogleDriveService drive) {
        this.materials = materials;
        this.drive = drive;
    }

    @GetMapping("/gdrive/{library}/list-files")
    public FileListResponse listFiles(
            @PathVariable String library,
            @RequestParam(value = "status", defaultValue = "active") String status) {
        requireLibrary(library);
        String resolved = status == null ? "active" : status.toLowerCase(Locale.ROOT);
        if (!resolved.equals("active") && !resolved.equals("archived") && !resolved.equals("all")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "status must be one of: active, archived, all");
        }
        List<MaterialFile> found = materials.findAllByLibraryOrderByCreatedAtDesc(library).stream()
                // Treat rows created before the status column as active.
                .filter(material -> "all".equals(resolved)
                        || resolved.equals(material.getStatus() == null ? "active" : material.getStatus()))
                .toList();
        return new FileListResponse(found.stream().map(this::toResponse).toList());
    }

    @PatchMapping("/gdrive/{library}/archive-file/{fileId}")
    public ResponseEntity<?> archiveFile(
            @PathVariable String library,
            @PathVariable String fileId,
            HttpServletRequest request) {
        return setStatus(library, fileId, "archived", request);
    }

    @PatchMapping("/gdrive/{library}/restore-file/{fileId}")
    public ResponseEntity<?> restoreFile(
            @PathVariable String library,
            @PathVariable String fileId,
            HttpServletRequest request) {
        return setStatus(library, fileId, "active", request);
    }

    private ResponseEntity<?> setStatus(String library, String fileId, String status, HttpServletRequest request) {
        requireLibrary(library);
        AuthContext.requireAdmin(request);
        MaterialFile material = materials.findByLibraryAndFileId(library, fileId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "File not found"));
        material.setStatus(status);
        materials.save(material);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/gdrive/{library}/upload")
    public ResponseEntity<MaterialResponse> upload(
            @PathVariable String library,
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "title", required = false) String title,
            @RequestParam(value = "category", required = false) String category,
            @RequestParam(value = "folder_id", required = false) String folderId,
            @RequestParam(value = "make_public", defaultValue = "false") boolean makePublic,
            HttpServletRequest request) throws IOException {

        requireLibrary(library);
        AuthContext.requireAdmin(request);

        if (file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a file to upload");
        }
        if (file.getSize() > MAX_FILE_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "File must be smaller than 25 MB");
        }

        String originalName = originalName(file);
        if (originalName.length() > 200) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Filename is too long");
        }
        String extension = extension(originalName);
        if (extension == null || !ALLOWED_EXTENSIONS.contains(extension)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Unsupported file type. Allowed: PDF, Word, PowerPoint, Excel, text, "
                            + "PNG/JPEG/GIF/WebP images, MP3/MP4 and ZIP");
        }
        if (folderId == null || !FOLDER_ID.matcher(folderId.trim()).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Enter a valid Google Drive folder ID (letters, numbers, - and _, at least 10 characters)");
        }

        String resolvedTitle = title == null || title.isBlank() ? originalName : title.trim();
        String resolvedCategory = category == null || category.isBlank() ? "General" : category.trim();
        if (resolvedTitle.length() > 200 || resolvedCategory.length() > 80) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Title must be 200 characters or fewer and topic 80 characters or fewer");
        }
        String description = "Title: " + resolvedTitle + " | Category: " + resolvedCategory;

        MaterialFile material = new MaterialFile();
        material.setLibrary(library);
        material.setName(originalName);
        material.setMimeType(file.getContentType());
        material.setSize(file.getSize());
        material.setDescription(description);

        Optional<SharedDriveAccount> active = drive.activeAccount();
        if (active.isPresent() && !drive.hasDriveScope(active.get())) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                    "The active Drive account was connected without Drive permission. "
                            + "Reconnect it from the upload dialog, then try again.");
        }
        if (active.isPresent()) {
            try {
                String accessToken = drive.accessToken(active.get());
                GoogleDriveService.DriveFile uploaded = drive.uploadFile(
                        accessToken, folderId, material.getName(), material.getMimeType(),
                        file.getBytes(), description, makePublic);
                material.setFileId(uploaded.id());
                material.setWebViewLink(uploaded.webViewLink());
                material.setDriveAccount(active.get().getGoogleEmail());
            } catch (IllegalStateException exception) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                        "Google Drive upload failed: " + exception.getMessage(), exception);
            }
        } else {
            // No Drive connection yet: keep the metadata and folder link so the item
            // still appears in the library and the admin knows where to place the file.
            material.setFileId(UUID.randomUUID().toString());
            material.setWebViewLink(folderId == null || folderId.isBlank()
                    ? null
                    : "https://drive.google.com/drive/folders/" + folderId.trim());
        }

        return ResponseEntity.status(HttpStatus.CREATED).body(toResponse(materials.save(material)));
    }

    @DeleteMapping("/gdrive/{library}/delete-file/{fileId}")
    public ResponseEntity<?> deleteFile(
            @PathVariable String library,
            @PathVariable String fileId,
            HttpServletRequest request) {
        requireLibrary(library);
        AuthContext.requireAdmin(request);
        MaterialFile material = materials.findByLibraryAndFileId(library, fileId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "File not found"));

        // Delete from the account that actually owns the file, not whichever one is active.
        SharedDriveAccount owner = material.getDriveAccount() == null || material.getDriveAccount().isBlank()
                ? drive.activeAccount().orElse(null)
                : drive.accountFor(material.getDriveAccount()).orElse(null);
        if (owner != null) {
            try {
                drive.deleteFile(drive.accessToken(owner), fileId);
            } catch (IllegalStateException exception) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                        "Google Drive delete failed: " + exception.getMessage(), exception);
            }
        }
        materials.delete(material);
        return ResponseEntity.ok().build();
    }

    /** Diagnostic: shows how existing Drive files are described before importing them. */
    @GetMapping("/gdrive/{library}/import/preview")
    public java.util.Map<String, Object> previewImportFiles(
            @PathVariable String library,
            @RequestParam(value = "folder_id", required = false) String folderId,
            HttpServletRequest request) {
        requireLibrary(library);
        AuthContext.requireAdmin(request);
        SharedDriveAccount account = drive.activeAccount().orElseThrow(() ->
                new ResponseStatusException(HttpStatus.CONFLICT, "Connect a Google Drive account first"));
        List<Map<String, Object>> samples = drive.listFiles(drive.accessToken(account),
                normalizeFolderId(folderId)).stream().limit(20).map(item -> {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("name", item.name());
            row.put("description", item.description());
            row.put("matches", parseLibraryMetadata(item.description(), library) != null);
            return row;
        }).toList();
        return Map.of("samples", samples);
    }

    /**
     * Registers files that already exist in Google Drive. No bytes are copied or re-uploaded:
     * the old site kept its titles/topics in the Drive description, so we read that metadata here.
     */
    @PostMapping("/gdrive/{library}/import")
    public Map<String, Object> importExistingFiles(
            @PathVariable String library,
            @RequestParam(value = "folder_id", required = false) String folderId,
            HttpServletRequest request) {

        requireLibrary(library);
        AuthContext.requireAdmin(request);
        String resolvedFolder = normalizeFolderId(folderId);
        return importFromFolders(library, resolvedFolder == null ? List.of() : List.of(resolvedFolder));
    }

    /** Uses the folder IDs saved by the old website, so SOW modules move over in one click. */
    @PostMapping("/gdrive/{library}/import/old-folders")
    public Map<String, Object> importOldFolders(
            @PathVariable String library,
            HttpServletRequest request) {

        requireLibrary(library);
        AuthContext.requireAdmin(request);
        if (oldDatabaseUrl == null || oldDatabaseUrl.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "OLD_DATABASE_URL is not configured for the old website database");
        }

        List<String> folderIds = new ArrayList<>();
        String sql = "SELECT key, value FROM app_settings WHERE key LIKE ?";
        try (Connection connection = OldDatabase.open(oldDatabaseUrl);
             PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setString(1, library + "_folder%");
            try (ResultSet rows = statement.executeQuery()) {
                while (rows.next()) {
                    String value = rows.getString("value");
                    if (value == null || value.isBlank()) continue;
                    String folderId = normalizeFolderId(value);
                    if (folderId != null && !folderIds.contains(folderId)) folderIds.add(folderId);
                }
            }
        } catch (Exception exception) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                    "Could not read the old website's folder settings. Check OLD_DATABASE_URL.", exception);
        }
        if (folderIds.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND,
                    "No folders were saved for " + library + " on the old website");
        }
        return importFromFolders(library, folderIds);
    }

    private Map<String, Object> importFromFolders(String library, List<String> folderIds) {
        boolean folderScoped = !folderIds.isEmpty();
        List<SharedDriveAccount> usable = drive.accounts().stream()
                .filter(account -> drive.hasDriveScope(account))
                .toList();
        if (usable.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Connect a Google Drive account with Drive permission first");
        }

        int scanned = 0;
        int imported = 0;
        int skipped = 0;
        List<String> errors = new ArrayList<>();
        for (SharedDriveAccount account : usable) {
            for (String folderId : folderIds) {
                try {
                    for (GoogleDriveService.DriveItem item : drive.listFiles(
                            drive.accessToken(account), folderId)) {
                        scanned++;
                        LibraryMetadata metadata = folderScoped
                                ? parseMetadata(item.description())
                                : parseLibraryMetadata(item.description(), library);
                        if (metadata == null && folderScoped) {
                            metadata = new LibraryMetadata(titleFromFilename(item.name()), "General");
                        }
                        if (metadata == null
                                || materials.findByLibraryAndFileId(library, item.id()).isPresent()) {
                            skipped++;
                            continue;
                        }
                        MaterialFile material = new MaterialFile();
                        material.setLibrary(library);
                        material.setFileId(item.id());
                        material.setName(item.name());
                        material.setMimeType(item.mimeType());
                        material.setSize(item.size());
                        material.setDescription(
                                "Title: " + metadata.title() + " | Category: " + metadata.category());
                        material.setWebViewLink(item.webViewLink() != null ? item.webViewLink()
                                : "https://drive.google.com/file/d/" + item.id() + "/view");
                        material.setDriveAccount(account.getGoogleEmail());
                        material.setStatus("active");
                        if (item.createdTime() != null) {
                            try {
                                material.setCreatedAt(Instant.parse(item.createdTime()));
                            } catch (RuntimeException ignored) {
                                // Keep the current timestamp when Drive returns an unusual value.
                            }
                        }
                        materials.save(material);
                        imported++;
                    }
                } catch (Exception exception) {
                    String reason = friendlyImportError(exception);
                    log.warn("Drive import failed for {} in {}: {}",
                            account.getGoogleEmail(), folderId, reason);
                    errors.add(account.getGoogleEmail() + ": " + reason);
                }
            }
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("scanned", scanned);
        result.put("imported", imported);
        result.put("skipped", skipped);
        result.put("errors", errors);
        return result;
    }

    private record LibraryMetadata(String title, String category) {
    }

    /** Accepts a raw folder ID or a Google Drive folder URL. */
    private static String normalizeFolderId(String value) {
        if (value == null || value.isBlank()) return null;
        String text = value.trim();
        Matcher matcher = Pattern.compile("(?:folders/|[?&]id=)([A-Za-z0-9_-]{10,100})").matcher(text);
        if (matcher.find()) return matcher.group(1);
        if (!FOLDER_ID.matcher(text).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Enter a Google Drive folder link or a valid folder ID");
        }
        return text;
    }

    /**
     * Old descriptions look like `Title: ... | Category: ...` (teaching) or
     * `Section: sow1 | Title: ... | Category: ...` (SOW). The section keeps libraries apart.
     */
    private static LibraryMetadata parseLibraryMetadata(String description, String library) {
        if (description == null || description.isBlank()) return null;
        String lower = description.toLowerCase(Locale.ROOT);
        boolean sectioned = lower.contains("section:");
        if ("teaching".equals(library) ? sectioned : !lower.contains("section: " + library)) {
            return null;
        }
        return parseMetadata(description);
    }

    /** Reads the `Title: ... | Category: ...` format used by the old website. */
    private static LibraryMetadata parseMetadata(String description) {
        if (description == null || description.isBlank()) return null;
        String lower = description.toLowerCase(Locale.ROOT);
        int titleIndex = lower.indexOf("title:");
        if (titleIndex < 0) return null;

        String remainder = description.substring(titleIndex + 6).trim();
        String[] parts = remainder.split("\\|", 2);
        String title = parts[0].trim();
        String category = "General";
        if (parts.length > 1 && parts[1].trim().toLowerCase(Locale.ROOT).startsWith("category:")) {
            category = parts[1].trim().substring("category:".length()).trim();
        }
        if (title.isBlank()) title = "Untitled";
        if (title.length() > 200) title = title.substring(0, 200);
        if (category.isBlank()) category = "General";
        if (category.length() > 80) category = category.substring(0, 80);
        return new LibraryMetadata(title, category);
    }

    private static String titleFromFilename(String name) {
        if (name == null || name.isBlank()) return "Untitled";
        int dot = name.lastIndexOf('.');
        String title = dot > 0 ? name.substring(0, dot) : name;
        return title.isBlank() ? "Untitled" : (title.length() > 200 ? title.substring(0, 200) : title);
    }

    /** Turns raw Google API failures into instructions an admin can act on. */
    private static String friendlyImportError(Exception exception) {
        String reason = exception.getMessage();
        if (reason == null || reason.isBlank()) return exception.getClass().getSimpleName();
        if (reason.contains("unauthorized_client") || reason.contains("invalid_grant")
                || reason.contains("Google OAuth request failed (401")) {
            return "Google authorization expired. Disconnect and reconnect this Drive account.";
        }
        if (reason.contains("Google Drive list failed (403") || reason.contains("Google Drive list failed (404")
                || reason.contains("insufficientFilePermissions") || reason.contains("notFound")) {
            return "This account cannot access that folder. Share the folder with it.";
        }
        return reason;
    }

    private void requireLibrary(String library) {
        if (!LIBRARIES.contains(library)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown library: " + library);
        }
    }

    private String originalName(MultipartFile file) {
        return file.getOriginalFilename() != null ? file.getOriginalFilename() : "Untitled";
    }

    private static String extension(String filename) {
        int dot = filename.lastIndexOf('.');
        return dot < 0 || dot == filename.length() - 1
                ? null
                : filename.substring(dot + 1).toLowerCase(Locale.ROOT);
    }

    private MaterialResponse toResponse(MaterialFile material) {
        return new MaterialResponse(
                material.getFileId(),
                material.getName(),
                material.getMimeType(),
                material.getSize(),
                material.getCreatedAt().toString(),
                material.getWebViewLink(),
                material.getDescription(),
                material.getStatus(),
                material.getDriveAccount());
    }
}
