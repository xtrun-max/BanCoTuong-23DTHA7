package com.kydaotranhhung.backend.dto;

import com.kydaotranhhung.backend.entity.User;

public record LeaderboardEntryResponse(
        int rank,
        Long userId,
        String username,
        String displayName,
        String avatarUrl,
        Integer eloRating,
        Integer gamesPlayed,
        Integer wins,
        Integer losses,
        Integer draws,
        double winRate
) {
    public static LeaderboardEntryResponse from(User user, int rank) {
        int played = user.getGamesPlayed();
        int wins = user.getWins();
        double rate = played > 0 ? Math.round((wins * 1000.0) / played) / 10.0 : 0.0;
        return new LeaderboardEntryResponse(
                rank,
                user.getId(),
                user.getUsername(),
                user.getDisplayName(),
                user.getAvatarUrl(),
                user.getEloRating(),
                played,
                wins,
                user.getLosses(),
                user.getDraws(),
                rate
        );
    }
}
