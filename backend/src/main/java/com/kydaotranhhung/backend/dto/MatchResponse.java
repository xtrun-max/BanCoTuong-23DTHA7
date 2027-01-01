package com.kydaotranhhung.backend.dto;

import java.time.Duration;
import java.time.LocalDateTime;

import tools.jackson.databind.JsonNode;

import com.kydaotranhhung.backend.entity.ChessMatch;
import com.kydaotranhhung.backend.entity.User;
import com.kydaotranhhung.backend.service.MatchInteractionService;

public record MatchResponse(
    Long id,
    String roomCode,
    String matchStatus,
    String currentTurn,
    Long redUserId,
    String redUsername,
    Long blackUserId,
    String blackUsername,
    Integer initialTimeSeconds,
    Integer incrementSeconds,
    Long redRemainingMs,
    Long blackRemainingMs,
    JsonNode boardState,
    Integer moveCount,
    LocalDateTime startedAt,
    LocalDateTime turnStartedAt,
    Long currentTurnElapsedMs,
    Long winnerUserId,
    String winnerUsername,
    String endReason,
    boolean redRematchRequested,
    boolean blackRematchRequested,
    // Đề nghị hòa đang chờ (RED / BLACK / null)
    String drawOfferedBy,
    // Đề nghị xin đi lại đang chờ (RED / BLACK / null) (BAN-32, BAN-33)
    String undoOfferedBy,
    // Giới hạn thời gian mỗi lượt đi (15 giây theo BAN-29, BAN-30)
    Integer turnLimitSeconds,
    // Thông tin hồ sơ và ELO quân Đỏ
    String redDisplayName,
    String redAvatarUrl,
    Integer redElo,
    Integer redRatingBefore,
    Integer redRatingChange,
    // Thông tin hồ sơ và ELO quân Đen
    String blackDisplayName,
    String blackAvatarUrl,
    Integer blackElo,
    Integer blackRatingBefore,
    Integer blackRatingChange,
    LocalDateTime endedAt
) {

    public static MatchResponse from(ChessMatch match) {
        return from(match, null);
    }

    public static MatchResponse from(ChessMatch match, String undoOfferedBy) {

        LocalDateTime now = LocalDateTime.now();

        long elapsedMs = 0L;

        if ("PLAYING".equalsIgnoreCase(match.getMatchStatus())
                && match.getTurnStartedAt() != null) {

            elapsedMs = Math.max(
                0L,
                Duration.between(
                    match.getTurnStartedAt(),
                    now
                ).toMillis()
            );
        }

        User redUser = match.getRedUser();
        User blackUser = match.getBlackUser();
        User winner = match.getWinnerUser();

        return new MatchResponse(
            match.getId(),
            match.getRoom().getRoomCode(),
            match.getMatchStatus(),
            match.getCurrentTurn(),
            redUser.getId(),
            redUser.getUsername(),
            blackUser.getId(),
            blackUser.getUsername(),
            match.getInitialTimeSeconds(),
            match.getIncrementSeconds(),
            match.getRedRemainingMs(),
            match.getBlackRemainingMs(),
            match.getBoardState(),
            match.getMoveCount(),
            match.getStartedAt(),
            match.getTurnStartedAt(),
            elapsedMs,
            winner != null ? winner.getId() : null,
            winner != null ? winner.getUsername() : null,
            match.getEndReason(),
            match.isRedRematchRequested(),
            match.isBlackRematchRequested(),
            match.getDrawOfferedBy(),
            undoOfferedBy,
            MatchInteractionService.TURN_LIMIT_SECONDS,
            redUser.getDisplayName(),
            redUser.getAvatarUrl(),
            redUser.getEloRating(),
            match.getRedRatingBefore(),
            match.getRedRatingChange(),
            blackUser.getDisplayName(),
            blackUser.getAvatarUrl(),
            blackUser.getEloRating(),
            match.getBlackRatingBefore(),
            match.getBlackRatingChange(),
            match.getEndedAt()
        );
    }
}
