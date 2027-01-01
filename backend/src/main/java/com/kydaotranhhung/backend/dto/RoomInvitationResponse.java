
package com.kydaotranhhung.backend.dto;

import java.time.LocalDateTime;

import com.kydaotranhhung.backend.entity.RoomInvitation;

public record RoomInvitationResponse(
    Long id,
    String roomCode,
    String roomName,
    String inviterUsername,
    String inviteeUsername,
    String invitationStatus,
    LocalDateTime createdAt,
    LocalDateTime expiresAt,
    String message
) {

    public static RoomInvitationResponse from(
            RoomInvitation invitation,
            String message) {

        return new RoomInvitationResponse(
            invitation.getId(),
            invitation.getRoom().getRoomCode(),
            invitation.getRoom().getRoomName(),
            invitation.getInviter().getUsername(),
            invitation.getInvitee().getUsername(),
            invitation.getInvitationStatus(),
            invitation.getCreatedAt(),
            invitation.getExpiresAt(),
            message
        );
    }
}
