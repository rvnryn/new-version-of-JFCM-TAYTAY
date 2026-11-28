package com.jfcm.portal.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LoginRequest(
        @JsonProperty("identifier") @Size(max = 190) String identifier,
        @JsonProperty("email") @Size(max = 190) String email,
        @JsonProperty("password") @NotBlank @Size(max = 100) String password) {

    public String login() {
        return identifier != null && !identifier.isBlank() ? identifier.trim() : email;
    }
}
