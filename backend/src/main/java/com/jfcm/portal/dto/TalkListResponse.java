package com.jfcm.portal.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

public record TalkListResponse(
        @JsonProperty("success") boolean success,
        @JsonProperty("count") int count,
        @JsonProperty("videos") List<TalkResponse> videos) {
}
