package com.jfcm.portal.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.Size;

import java.util.List;

/** Bulk import payload: either pasted lines or structured entries. */
public record ImportTalksRequest(
        @JsonProperty("lines") @Size(max = 500) String lines,
        @JsonProperty("topic") @Size(max = 80) String topic,
        @JsonProperty("talks") @Size(max = 500) List<TalkEntry> talks) {

    public record TalkEntry(
            @JsonProperty("title") String title,
            @JsonProperty("youtubeLink") String youtubeLink,
            @JsonProperty("topic") String topic,
            @JsonProperty("customTopic") String customTopic,
            @JsonProperty("description") String description) {
    }
}
