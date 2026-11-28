package com.jfcm.portal.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UpdateProfileRequest(
        @JsonProperty("full_name") @NotBlank @Size(min = 2, max = 120) String fullName,
        @JsonProperty("email") @NotBlank @Email @Size(max = 190) String email,
        @JsonProperty("username") @NotBlank @Pattern(regexp = "^[A-Za-z0-9._-]{3,40}$",
                message = "Username must be 3-40 characters: letters, numbers, dot, underscore or hyphen")
        String username) {
}
