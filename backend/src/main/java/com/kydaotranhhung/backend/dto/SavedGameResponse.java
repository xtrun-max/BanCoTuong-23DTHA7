package com.kydaotranhhung.backend.dto;

import java.time.LocalDateTime;

import tools.jackson.databind.JsonNode;

import com.kydaotranhhung.backend.entity.SavedGame;

public record SavedGameResponse(
        Long id,
        Long matchId,
        String saveName,
        String gameMode,
        String currentTurn,
        JsonNode boardState,
        JsonNode lastMove,
        JsonNode moveHistory,
        String aiDifficulty,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
    public static SavedGameResponse from(SavedGame sg) {
        return new SavedGameResponse(
                sg.getId(),
                sg.getMatch() != null ? sg.getMatch().getId() : null,
                sg.getSaveName(),
                sg.getGameMode(),
                sg.getCurrentTurn(),
                sg.getBoardState(),
                sg.getLastMove(),
                sg.getMoveHistory(),
                sg.getAiDifficulty(),
                sg.getCreatedAt(),
                sg.getUpdatedAt()
        );
    }
}
