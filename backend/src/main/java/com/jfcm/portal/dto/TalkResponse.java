package com.jfcm.portal.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

public record TalkResponse(
        @JsonProperty("id") Long id,
        @JsonProperty("title") String title,
        @JsonProperty("videoType") String videoType,
        @JsonProperty("youtubeVideoId") String youtubeVideoId,
        @JsonProperty("youtubeLink") String youtubeLink,
        @JsonProperty("thumbnailUrl") String thumbnailUrl,
        @JsonProperty("topic") String topic,
        @JsonProperty("customTopic") String customTopic,
        @JsonProperty("description") String description,
        @JsonProperty("uploadedBy") String uploadedBy,
        @JsonProperty("uploadedAt") String uploadedAt,
        @JsonProperty("views") long views,
        @JsonProperty("status") String status,
        @JsonProperty("embedUrl") String embedUrl) {
}
