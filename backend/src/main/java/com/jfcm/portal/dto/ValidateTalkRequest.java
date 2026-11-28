package com.jfcm.portal.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ValidateTalkRequest(
        @JsonProperty("youtubeLink") @NotBlank @Size(max = 500) String youtubeLink) {
}
