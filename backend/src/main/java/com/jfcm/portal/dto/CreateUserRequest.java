package com.jfcm.portal.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CreateUserRequest(
        @JsonProperty("full_name") @NotBlank @Size(min = 2, max = 120) String fullName,
        @JsonProperty("username") @NotBlank @Pattern(regexp = "^[A-Za-z0-9._-]{3,40}$",
                message = "Username must be 3-40 characters: letters, numbers, dot, underscore or hyphen")
        String username,
        @JsonProperty("email") @NotBlank @Email @Size(max = 190) String email,
        @JsonProperty("password") @NotBlank
        @Pattern(regexp = "^(?=.*[A-Za-z])(?=.*\\d).{8,100}$",
                message = "Password must be 8-100 characters and include a letter and a number")
        String password,
        @JsonProperty("role") @NotBlank @Pattern(regexp = "(?i)^(user|admin)$",
                message = "Role must be either user or admin")
        String role) {
}
