package com.jfcm.portal.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record ChangePasswordRequest(
        @JsonProperty("current_password") @NotBlank @Size(max = 100) String currentPassword,
        @JsonProperty("new_password") @NotBlank
        @Pattern(regexp = "^(?=.*[A-Za-z])(?=.*\\d).{8,100}$",
                message = "Password must be 8-100 characters and include a letter and a number")
        String newPassword) {
}
