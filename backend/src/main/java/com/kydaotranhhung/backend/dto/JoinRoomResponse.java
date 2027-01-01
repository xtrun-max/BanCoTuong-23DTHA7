
package com.kydaotranhhung.backend.dto;

public record JoinRoomResponse(
    RoomResponse room,
    String playerColor,
    String message
) {}
