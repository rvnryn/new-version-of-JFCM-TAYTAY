package com.jfcm.portal.controller;

import com.jfcm.portal.dto.CreateUserRequest;
import com.jfcm.portal.dto.UserResponse;
import com.jfcm.portal.entity.AppUser;
import com.jfcm.portal.repository.AppUserRepository;
import com.jfcm.portal.util.AuthContext;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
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

import java.util.List;
import java.util.Locale;
import java.util.Map;

@RestController
@RequestMapping("/users")
public class UserController {

    private final AppUserRepository users;
    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    public UserController(AppUserRepository users) {
        this.users = users;
    }

    @GetMapping({"", "/"})
    public List<UserResponse> list(
            @RequestParam(value = "limit", defaultValue = "100") int limit,
            HttpServletRequest request) {
        AuthContext.requireAdmin(request);
        int safeLimit = Math.max(1, Math.min(limit, 500));
        return users.findAll().stream()
                .limit(safeLimit)
                .map(this::toResponse)
                .toList();
    }

    @PostMapping({"", "/"})
    public ResponseEntity<UserResponse> create(
            @Valid @RequestBody CreateUserRequest request,
            HttpServletRequest httpRequest) {
        AuthContext.requireAdmin(httpRequest);

        String email = request.email().trim();
        String username = request.username().trim();
        if (users.existsByEmailIgnoreCase(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already in use");
        }
        if (users.existsByUsernameIgnoreCase(username)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Username already in use");
        }

        String role = request.role() == null || request.role().isBlank()
                ? "user"
                : request.role().trim().toLowerCase(Locale.ROOT);
        if (!role.equals("admin") && !role.equals("user")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Role must be either user or admin");
        }

        AppUser user = new AppUser();
        user.setFullName(request.fullName().trim());
        user.setUsername(username);
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setRole(role);
        user.setActive(true);

        return ResponseEntity.status(HttpStatus.CREATED).body(toResponse(users.save(user)));
    }

    @PatchMapping("/{id}/archive")
    public UserResponse archive(@PathVariable Long id, HttpServletRequest request) {
        return setActive(id, false, request);
    }

    @PatchMapping("/{id}/restore")
    public UserResponse restore(@PathVariable Long id, HttpServletRequest request) {
        return setActive(id, true, request);
    }

    /** Permanently removes an account. Self-delete and deleting the last active admin are blocked. */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> permanentlyDelete(@PathVariable Long id, HttpServletRequest request) {
        AuthContext.requireAdmin(request);
        if (id.equals(AuthContext.userId(request))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You cannot delete your own account");
        }
        AppUser user = users.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        if ("admin".equalsIgnoreCase(user.getRole()) && user.isActive()) {
            long otherAdmins = users.findAll().stream()
                    .filter(candidate -> !id.equals(candidate.getId()))
                    .filter(candidate -> "admin".equalsIgnoreCase(candidate.getRole()))
                    .filter(AppUser::isActive)
                    .count();
            if (otherAdmins == 0) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "At least one active administrator must remain");
            }
        }
        users.delete(user);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}")
    public UserResponse get(@PathVariable Long id, HttpServletRequest request) {
        AuthContext.requireAdmin(request);
        return users.findById(id).map(this::toResponse)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
    }

    private UserResponse setActive(Long id, boolean active, HttpServletRequest request) {
        AuthContext.requireAdmin(request);
        if (id.equals(AuthContext.userId(request))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "You cannot archive or restore your own account");
        }
        AppUser user = users.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        user.setActive(active);
        return toResponse(users.save(user));
    }

    private UserResponse toResponse(AppUser user) {
        return new UserResponse(
                user.getId(), user.getFullName(), user.getUsername(), user.getEmail(),
                user.getRole(), user.isActive());
    }
}
