package com.kydaotranhhung.backend.dto;

import java.time.LocalDateTime;

import com.kydaotranhhung.backend.entity.User;

public record UserResponse(
    Long id,
    String username,
    String email,
    String displayName,
    String avatarUrl,
    String userRole,
    String accountStatus,
    Boolean emailVerified,
    Integer eloRating,
    Integer gamesPlayed,
    Integer wins,
    Integer losses,
    Integer draws,
    LocalDateTime createdAt,
    LocalDateTime lastLoginAt
) {

    public static UserResponse from(User user) {
        return new UserResponse(
            user.getId(),
            user.getUsername(),
            user.getEmail(),
            user.getDisplayName(),
            user.getAvatarUrl(),
            user.getUserRole(),
            user.getAccountStatus(),
            user.getEmailVerified(),
            user.getEloRating(),
            user.getGamesPlayed(),
            user.getWins(),
            user.getLosses(),
            user.getDraws(),
            user.getCreatedAt(),
            user.getLastLoginAt()
        );
    }
}
