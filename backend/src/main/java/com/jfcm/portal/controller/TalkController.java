package com.jfcm.portal.controller;

import com.jfcm.portal.dto.ImportTalksRequest;
import com.jfcm.portal.dto.TalkListResponse;
import com.jfcm.portal.dto.TalkResponse;
import com.jfcm.portal.dto.TalkUploadRequest;
import com.jfcm.portal.dto.ValidateTalkRequest;
import com.jfcm.portal.entity.AppUser;
import com.jfcm.portal.entity.TalkVideo;
import com.jfcm.portal.repository.AppUserRepository;
import com.jfcm.portal.repository.TalkVideoRepository;
import com.jfcm.portal.util.AuthContext;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.net.URLDecoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/api/jfcm-talks")
public class TalkController {

    private static final Pattern VIDEO_ID = Pattern.compile("^[A-Za-z0-9_-]{11}$");

    private final TalkVideoRepository talks;
    private final AppUserRepository users;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(20)).build();
    private final ObjectMapper mapper = new ObjectMapper();

    @Value("${app.old-backend-url:}")
    private String oldBackendUrl;

    public TalkController(TalkVideoRepository talks, AppUserRepository users) {
        this.talks = talks;
        this.users = users;
    }

    @GetMapping("/videos")
    public TalkListResponse videos(
            @RequestParam(value = "topic", required = false) String topic,
            @RequestParam(value = "sort", defaultValue = "newest") String sort,
            @RequestParam(value = "skip", defaultValue = "0") int skip,
            @RequestParam(value = "limit", defaultValue = "50") int limit,
            @RequestParam(value = "status", defaultValue = "active") String status) {

        String resolvedStatus = switch (status == null ? "active" : status.toLowerCase(Locale.ROOT)) {
            case "active" -> "active";
            case "archived" -> "inactive";
            case "all" -> null;
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "status must be one of: active, archived, all");
        };
        List<TalkVideo> source = resolvedStatus == null
                ? talks.findAllByOrderByUploadedAtDesc()
                : talks.findAllByStatusOrderByUploadedAtDesc(resolvedStatus);
        List<TalkResponse> videos = source.stream()
                .filter(video -> topic == null || topic.isBlank() || topic.equalsIgnoreCase("all")
                        || topic.equalsIgnoreCase(video.getTopic()))
                .sorted((first, second) -> "oldest".equalsIgnoreCase(sort)
                        ? first.getUploadedAt().compareTo(second.getUploadedAt())
                        : second.getUploadedAt().compareTo(first.getUploadedAt()))
                .skip(Math.max(0, skip))
                .limit(Math.max(1, Math.min(limit, 200)))
                .map(this::toResponse)
                .toList();

        return new TalkListResponse(true, videos.size(), videos);
    }

    @PostMapping("/validate-youtube")
    public Map<String, Object> validate(@Valid @RequestBody ValidateTalkRequest request) {
        String videoId = extractVideoId(request.youtubeLink());
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("valid", videoId != null);
        response.put("videoId", videoId);
        response.put("thumbnailUrl", videoId == null ? null : thumbnail(videoId));
        return response;
    }

    @PostMapping("/upload/youtube")
    public ResponseEntity<TalkResponse> upload(
            @Valid @RequestBody TalkUploadRequest request,
            HttpServletRequest httpRequest) {
        AuthContext.requireAdmin(httpRequest);

        String videoId = extractVideoId(request.youtubeLink());
        if (videoId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid YouTube URL");
        }
        if (talks.findByYoutubeVideoId(videoId).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This video has already been uploaded");
        }

        AppUser uploader = users.findById(AuthContext.userId(httpRequest)).orElse(null);
        TalkVideo video = new TalkVideo();
        video.setTitle(request.title().trim());
        video.setYoutubeVideoId(videoId);
        video.setYoutubeLink(request.youtubeLink().trim());
        video.setThumbnailUrl(thumbnail(videoId));
        video.setTopic(request.topic() == null || request.topic().isBlank() ? "General" : request.topic().trim());
        video.setCustomTopic(request.customTopic() == null ? null : request.customTopic().trim());
        video.setDescription(request.description() == null ? null : request.description().trim());
        video.setUploadedBy(uploader == null ? null : uploader.getFullName());
        video.setStatus("active");
        video.setViews(0);

        return ResponseEntity.status(HttpStatus.CREATED).body(toResponse(talks.save(video)));
    }

    /** Paste YouTube links from the old site. Lines may be `Title | https://...` or just a URL. */
    @PostMapping("/videos/import")
    public Map<String, Object> importVideos(
            @Valid @RequestBody ImportTalksRequest request,
            HttpServletRequest httpRequest) {
        AuthContext.requireAdmin(httpRequest);
        List<ImportTalksRequest.TalkEntry> entries = new ArrayList<>();
        if (request.talks() != null) {
            entries.addAll(request.talks());
        }
        if (request.lines() != null && !request.lines().isBlank()) {
            for (String raw : request.lines().split("\\R")) {
                String line = raw == null ? "" : raw.trim();
                if (line.isEmpty()) continue;
                int separator = line.lastIndexOf('|');
                String title = separator > 0 ? line.substring(0, separator).trim() : null;
                String link = separator > 0 ? line.substring(separator + 1).trim() : line;
                entries.add(new ImportTalksRequest.TalkEntry(title, link, request.topic(), null, null));
            }
        }
        return saveImportedVideos(entries, "General");
    }

    /** One-click migration: reads every page of the old site's public talks API. */
    @PostMapping("/videos/import-old")
    public Map<String, Object> importFromOldSite(HttpServletRequest httpRequest) {
        AuthContext.requireAdmin(httpRequest);
        String base = oldBackendUrl == null ? "" : oldBackendUrl.trim();
        if (base.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Old website URL is not configured (OLD_BACKEND_URL)");
        }
        String endpoint = base.replaceAll("/+$", "") + "/api/jfcm-talks/videos";
        List<ImportTalksRequest.TalkEntry> entries = new ArrayList<>();
        int skip = 0;
        while (true) {
            try {
                HttpRequest request = HttpRequest.newBuilder(URI.create(endpoint + "?limit=100&skip=" + skip))
                        .timeout(Duration.ofSeconds(20))
                        .GET()
                        .build();
                HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
                if (response.statusCode() >= 300) {
                    throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                            "Old website returned " + response.statusCode());
                }
                JsonNode videos = mapper.readTree(response.body()).path("videos");
                if (!videos.isArray() || videos.size() == 0) break;
                for (JsonNode video : videos) {
                    String link = video.path("youtubeLink").asText(null);
                    if (link == null || link.isBlank()) continue;
                    entries.add(new ImportTalksRequest.TalkEntry(
                            video.path("title").asText(null),
                            link,
                            video.path("topic").asText(null),
                            video.path("customTopic").asText(null),
                            video.path("description").asText(null)));
                }
                skip += videos.size();
                if (videos.size() < 100) break;
            } catch (ResponseStatusException exception) {
                throw exception;
            } catch (Exception exception) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                        "Could not read the old website: " + exception.getMessage(), exception);
            }
        }
        return saveImportedVideos(entries, "General");
    }

    private Map<String, Object> saveImportedVideos(
            List<ImportTalksRequest.TalkEntry> entries, String defaultTopic) {
        Set<String> known = new HashSet<>(talks.findAll().stream()
                .map(TalkVideo::getYoutubeVideoId)
                .toList());
        int imported = 0;
        int skipped = 0;
        List<String> errors = new ArrayList<>();
        for (ImportTalksRequest.TalkEntry entry : entries) {
            String link = entry.youtubeLink() == null ? "" : entry.youtubeLink().trim();
            String videoId = extractVideoId(link);
            if (videoId == null) {
                skipped++;
                errors.add("Invalid YouTube link: " + (link.length() > 120 ? link.substring(0, 120) : link));
                continue;
            }
            if (!known.add(videoId)) {
                skipped++;
                continue;
            }
            TalkVideo video = new TalkVideo();
            String title = entry.title() == null || entry.title().isBlank()
                    ? "Talk " + videoId
                    : entry.title().trim();
            video.setTitle(title.length() > 200 ? title.substring(0, 200) : title);
            video.setYoutubeVideoId(videoId);
            video.setYoutubeLink(link);
            video.setThumbnailUrl(thumbnail(videoId));
            String topic = entry.topic() == null || entry.topic().isBlank()
                    ? defaultTopic
                    : entry.topic().trim();
            if (topic.isBlank()) topic = "General";
            video.setTopic(topic.length() > 80 ? topic.substring(0, 80) : topic);
            video.setCustomTopic(trimToNull(entry.customTopic(), 80));
            video.setDescription(trimToNull(entry.description(), 2000));
            video.setUploadedBy("Imported");
            video.setViews(0);
            video.setStatus("active");
            talks.save(video);
            imported++;
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("total", entries.size());
        result.put("imported", imported);
        result.put("skipped", skipped);
        result.put("errors", errors);
        return result;
    }

    private static String trimToNull(String value, int maxLength) {
        if (value == null || value.isBlank()) return null;
        String text = value.trim();
        return text.length() > maxLength ? text.substring(0, maxLength) : text;
    }

    @DeleteMapping("/videos/{id}")
    public ResponseEntity<?> delete(@PathVariable Long id, HttpServletRequest request) {
        return setStatus(id, "inactive", request);
    }

    @PatchMapping("/videos/{id}/restore")
    public ResponseEntity<?> restore(@PathVariable Long id, HttpServletRequest request) {
        return setStatus(id, "active", request);
    }

    /** Removes the portal record for good. The linked YouTube video is not touched. */
    @DeleteMapping("/videos/{id}/permanent")
    public ResponseEntity<?> permanentlyDelete(@PathVariable Long id, HttpServletRequest request) {
        AuthContext.requireAdmin(request);
        TalkVideo video = talks.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Video not found"));
        talks.delete(video);
        return ResponseEntity.ok().build();
    }

    private ResponseEntity<?> setStatus(Long id, String status, HttpServletRequest request) {
        AuthContext.requireAdmin(request);
        TalkVideo video = talks.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Video not found"));
        video.setStatus(status);
        talks.save(video);
        return ResponseEntity.ok().build();
    }

    /** Accepts only real YouTube watch/embed/shorts/live URLs with an 11-character video ID. */
    private String extractVideoId(String value) {
        if (value == null || value.isBlank() || value.length() > 500) {
            return null;
        }
        try {
            URI uri = URI.create(value.trim());
            String scheme = uri.getScheme();
            if (scheme == null || !(scheme.equalsIgnoreCase("https") || scheme.equalsIgnoreCase("http"))) {
                return null;
            }
            String host = uri.getHost();
            if (host == null) {
                return null;
            }
            String lowerHost = host.toLowerCase(Locale.ROOT);
            String id;
            if (lowerHost.equals("youtu.be") || lowerHost.equals("www.youtu.be")
                    || lowerHost.equals("m.youtu.be")) {
                String path = uri.getPath();
                if (path == null || path.length() < 2) return null;
                id = path.substring(1).split("/")[0];
            } else if (lowerHost.equals("youtube.com") || lowerHost.equals("www.youtube.com")
                    || lowerHost.equals("m.youtube.com")) {
                String path = uri.getPath();
                if (path == null) return null;
                if (path.equals("/watch")) {
                    String query = uri.getRawQuery();
                    if (query == null) return null;
                    id = null;
                    for (String part : query.split("&")) {
                        if (part.startsWith("v=")) {
                            id = URLDecoder.decode(part.substring(2), StandardCharsets.UTF_8);
                            break;
                        }
                    }
                } else if (path.startsWith("/embed/") || path.startsWith("/shorts/")
                        || path.startsWith("/live/")) {
                    String[] segments = path.split("/");
                    id = segments.length > 2 ? segments[2] : null;
                } else {
                    return null;
                }
            } else {
                return null;
            }
            return id != null && VIDEO_ID.matcher(id).matches() ? id : null;
        } catch (IllegalArgumentException exception) {
            return null;
        }
    }

    private String thumbnail(String videoId) {
        return "https://img.youtube.com/vi/" + videoId + "/maxresdefault.jpg";
    }

    private TalkResponse toResponse(TalkVideo video) {
        return new TalkResponse(
                video.getId(),
                video.getTitle(),
                "youtube",
                video.getYoutubeVideoId(),
                video.getYoutubeLink(),
                video.getThumbnailUrl(),
                video.getTopic(),
                video.getCustomTopic(),
                video.getDescription(),
                video.getUploadedBy(),
                video.getUploadedAt().toString(),
                video.getViews(),
                video.getStatus(),
                "https://www.youtube.com/embed/" + video.getYoutubeVideoId());
    }
}
