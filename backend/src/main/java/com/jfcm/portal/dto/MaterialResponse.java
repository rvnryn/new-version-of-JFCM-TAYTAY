package com.jfcm.portal.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

public record MaterialResponse(
        @JsonProperty("id") String id,
        @JsonProperty("name") String name,
        @JsonProperty("mimeType") String mimeType,
        @JsonProperty("size") Long size,
        @JsonProperty("createdTime") String createdTime,
        @JsonProperty("webViewLink") String webViewLink,
        @JsonProperty("description") String description,
        @JsonProperty("status") String status,
        @JsonProperty("driveAccount") String driveAccount) {
}
