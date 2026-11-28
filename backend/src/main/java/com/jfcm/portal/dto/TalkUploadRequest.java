package com.jfcm.portal.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record TalkUploadRequest(
        @JsonProperty("title") @NotBlank @Size(max = 200) String title,
        @JsonProperty("youtubeLink") @NotBlank @Size(max = 500) String youtubeLink,
        @JsonProperty("topic") @Size(max = 80) String topic,
        @JsonProperty("customTopic") @Size(max = 80) String customTopic,
        @JsonProperty("description") @Size(max = 2000) String description) {
}
