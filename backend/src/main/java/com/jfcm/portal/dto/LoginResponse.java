package com.jfcm.portal.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

public record LoginResponse(
        @JsonProperty("access_token") String accessToken,
        @JsonProperty("token") String token,
        @JsonProperty("user") LoginUser user) {

    public record LoginUser(
            @JsonProperty("id") String id,
            @JsonProperty("email") String email,
            @JsonProperty("name") String name,
            @JsonProperty("role") String role) {
    }
}
