
package com.kydaotranhhung.backend.dto;

import tools.jackson.databind.JsonNode;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

public record WebRtcSignalRequest(

    @NotBlank
    @Pattern(
        regexp = "OFFER|ANSWER|ICE_CANDIDATE|HANGUP",
        message = "Loại tín hiệu WebRTC không hợp lệ"
    )
    String type,

    @NotNull(message = "Payload không được để trống")
    JsonNode payload

) {
}
