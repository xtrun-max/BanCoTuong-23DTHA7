
package com.kydaotranhhung.backend.dto;

import java.time.Instant;

import tools.jackson.databind.JsonNode;

public record WebRtcSignalResponse(

    String roomCode,

    String type,

    Long senderUserId,

    String senderUsername,

    String senderDisplayName,

    JsonNode payload,

    Instant sentAt

) {
}
