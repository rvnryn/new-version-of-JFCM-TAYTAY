package com.jfcm.portal.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

public record MemberResponse(
        @JsonProperty("id") Long id,
        @JsonProperty("full_name") String fullName,
        @JsonProperty("username") String username,
        @JsonProperty("email") String email,
        @JsonProperty("role") String role,
        @JsonProperty("is_active") boolean active,
        @JsonProperty("profile_picture") String profilePicture,
        @JsonProperty("created_at") String createdAt) {
}
