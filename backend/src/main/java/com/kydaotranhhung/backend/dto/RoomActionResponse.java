package com.kydaotranhhung.backend.dto;

public record RoomActionResponse(
        RoomResponse room,
        String message,
        boolean membershipRetained
) {
}