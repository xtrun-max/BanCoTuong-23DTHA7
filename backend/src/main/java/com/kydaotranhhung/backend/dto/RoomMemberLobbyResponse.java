
package com.kydaotranhhung.backend.dto;

public record RoomMemberLobbyResponse(
    Long userId,
    String username,
    String displayName,
    String avatarUrl,
    String playerColor,
    boolean ready,
    boolean host
) {
}
