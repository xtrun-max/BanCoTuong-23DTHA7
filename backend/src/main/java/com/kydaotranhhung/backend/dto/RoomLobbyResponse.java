package com.kydaotranhhung.backend.dto;

import java.util.List;

public record RoomLobbyResponse(
    RoomResponse room,
    List<RoomMemberLobbyResponse> members,
    boolean allReady,
    boolean canStart
) {
}