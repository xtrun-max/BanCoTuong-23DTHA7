package com.kydaotranhhung.backend.dto;

import java.time.LocalDateTime;

import com.kydaotranhhung.backend.entity.Room;

public record RoomResponse(

    Long id,
    String roomCode,
    String roomName,
    String creatorUsername,
    String visibility,
    String roomStatus,
    Integer maxPlayers,
    long currentPlayers,
    Integer timeLimitSeconds,
    Integer incrementSeconds,
    LocalDateTime createdAt,
    boolean hasPassword

) {

    public static RoomResponse from(
            Room room,
            long currentPlayers) {

        return new RoomResponse(
                room.getId(),
                room.getRoomCode(),
                room.getRoomName(),
                room.getCreator().getUsername(),
                room.getVisibility(),
                room.getRoomStatus(),
                room.getMaxPlayers().intValue(),
                currentPlayers,
                room.getTimeLimitSeconds(),
                room.getIncrementSeconds(),
                room.getCreatedAt(),
                room.getPasswordHash() != null
                        && !room.getPasswordHash().isBlank()
        );
    }

    // Giữ constructor cũ để tương thích với code hiện tại.
    public RoomResponse(
            Long id,
            String roomCode,
            String roomName,
            String creatorUsername,
            String visibility,
            String roomStatus,
            Integer maxPlayers,
            long currentPlayers,
            Integer timeLimitSeconds,
            Integer incrementSeconds,
            LocalDateTime createdAt) {

        this(
            id,
            roomCode,
            roomName,
            creatorUsername,
            visibility,
            roomStatus,
            maxPlayers,
            currentPlayers,
            timeLimitSeconds,
            incrementSeconds,
            createdAt,
            false
        );
    }
}