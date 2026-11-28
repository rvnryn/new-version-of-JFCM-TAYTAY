package com.jfcm.portal.controller;

import com.jfcm.portal.config.AuthInterceptor;
import com.jfcm.portal.config.JwtService;
import com.jfcm.portal.dto.LoginRequest;
import com.jfcm.portal.dto.ChangePasswordRequest;
import com.jfcm.portal.dto.LoginResponse;
import com.jfcm.portal.dto.MemberResponse;
import com.jfcm.portal.dto.UpdateProfileRequest;
import com.jfcm.portal.entity.AppUser;
import com.jfcm.portal.repository.AppUserRepository;
import com.jfcm.portal.util.AuthContext;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.util.Base64;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/auth")
public class AuthController {

    private final AppUserRepository users;
    private final JwtService jwtService;
    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    private static final Set<String> ALLOWED_IMAGE_TYPES =
            Set.of("image/png", "image/jpeg", "image/gif", "image/webp");

    @Value("${app.avatar-max-bytes}")
    private long avatarMaxBytes;

    public AuthController(AppUserRepository users, JwtService jwtService) {
        this.users = users;
        this.jwtService = jwtService;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody LoginRequest request) {
        String login = request.login();
        if (login == null || login.isBlank() || request.password() == null || request.password().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("detail", "Email/username and password are required"));
        }

        AppUser user = users.findByEmailIgnoreCase(login.trim())
                .or(() -> users.findByUsernameIgnoreCase(login.trim()))
                .orElse(null);

        if (user == null || !user.isActive() || !passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("detail", "Invalid email or password"));
        }

        String token = jwtService.generateToken(user.getId(), user.getEmail(), user.getRole());
        LoginResponse.LoginUser payload = new LoginResponse.LoginUser(
                String.valueOf(user.getId()), user.getEmail(), user.getFullName(), user.getRole());

        return ResponseEntity.ok(new LoginResponse(token, token, payload));
    }

    @GetMapping("/me")
    public MemberResponse me(HttpServletRequest request) {
        return users.findById(AuthContext.userId(request))
                .map(this::toMember)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));
    }

    @PatchMapping("/me")
    public MemberResponse updateProfile(
            @Valid @RequestBody UpdateProfileRequest request,
            HttpServletRequest httpRequest) {

        AppUser user = users.findById(AuthContext.userId(httpRequest))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));

        String email = request.email().trim();
        String username = request.username().trim();
        if (!email.equalsIgnoreCase(user.getEmail()) && users.findByEmailIgnoreCase(email).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "That email is already in use");
        }
        if (!username.equalsIgnoreCase(user.getUsername()) && users.findByUsernameIgnoreCase(username).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "That username is already taken");
        }

        user.setFullName(request.fullName().trim());
        user.setEmail(email);
        user.setUsername(username);
        return toMember(users.save(user));
    }

    @PostMapping("/change-password")
    public ResponseEntity<?> changePassword(
            @Valid @RequestBody ChangePasswordRequest request,
            HttpServletRequest httpRequest) {

        AppUser user = users.findById(AuthContext.userId(httpRequest))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));
        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Current password is incorrect");
        }
        if (passwordEncoder.matches(request.newPassword(), user.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "New password must be different from the current password");
        }
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        users.save(user);
        return ResponseEntity.ok(Map.of("message", "Password updated successfully"));
    }

    @PostMapping("/profile-picture")
    public ResponseEntity<?> uploadProfilePicture(
            @RequestParam("file") MultipartFile file,
            HttpServletRequest request) throws IOException {

        String contentType = file.getContentType();
        if (file.isEmpty() || contentType == null || !ALLOWED_IMAGE_TYPES.contains(contentType.toLowerCase(Locale.ROOT))) {
            return ResponseEntity.badRequest().body(Map.of("detail",
                    "Choose a PNG, JPEG, GIF or WebP image"));
        }
        if (file.getSize() > avatarMaxBytes) {
            return ResponseEntity.badRequest().body(Map.of("detail", "Image must be smaller than 2 MB"));
        }
        if (file.getOriginalFilename() != null && file.getOriginalFilename().length() > 200) {
            return ResponseEntity.badRequest().body(Map.of("detail", "Image filename is too long"));
        }
        byte[] bytes = file.getBytes();
        if (!hasImageSignature(bytes, contentType.toLowerCase(Locale.ROOT))) {
            return ResponseEntity.badRequest().body(Map.of("detail",
                    "The file is not a valid PNG, JPEG, GIF or WebP image"));
        }

        AppUser user = users.findById(AuthContext.userId(request))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));

        String dataUrl = "data:" + contentType.toLowerCase(Locale.ROOT) + ";base64,"
                + Base64.getEncoder().encodeToString(bytes);
        user.setProfilePicture(dataUrl);
        users.save(user);

        return ResponseEntity.ok(Map.of("profile_picture", dataUrl));
    }

    @DeleteMapping("/profile-picture")
    public ResponseEntity<?> deleteProfilePicture(HttpServletRequest request) {
        AppUser user = users.findById(AuthContext.userId(request))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));
        user.setProfilePicture(null);
        users.save(user);
        return ResponseEntity.ok(Map.of("profile_picture", ""));
    }

    /** Small helper endpoint useful when debugging the JWT interceptor. */
    @GetMapping("/test-auth")
    public Map<String, Object> testAuth(HttpServletRequest request) {
        return Map.of(
                "userId", String.valueOf(request.getAttribute(AuthInterceptor.USER_ID)),
                "role", String.valueOf(request.getAttribute(AuthInterceptor.ROLE)));
    }

    private static boolean hasImageSignature(byte[] bytes, String contentType) {
        if (bytes.length < 12) return false;
        return switch (contentType) {
            case "image/png" -> bytes[0] == (byte) 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E
                    && bytes[3] == 0x47 && bytes[4] == 0x0D && bytes[5] == 0x0A;
            case "image/jpeg" -> bytes[0] == (byte) 0xFF && bytes[1] == (byte) 0xD8 && bytes[2] == (byte) 0xFF;
            case "image/gif" -> bytes[0] == 'G' && bytes[1] == 'I' && bytes[2] == 'F';
            case "image/webp" -> bytes[0] == 'R' && bytes[1] == 'I' && bytes[2] == 'F' && bytes[3] == 'F'
                    && bytes[8] == 'W' && bytes[9] == 'E' && bytes[10] == 'B' && bytes[11] == 'P';
            default -> false;
        };
    }

    private MemberResponse toMember(AppUser user) {
        return new MemberResponse(
                user.getId(),
                user.getFullName(),
                user.getUsername(),
                user.getEmail(),
                user.getRole(),
                user.isActive(),
                user.getProfilePicture(),
                user.getCreatedAt() == null ? null : user.getCreatedAt().toString());
    }
}
