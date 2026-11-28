package com.jfcm.portal.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

public record FileListResponse(@JsonProperty("files") List<MaterialResponse> files) {
}
