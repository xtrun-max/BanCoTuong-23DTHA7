package com.kydaotranhhung.backend.dto;

import tools.jackson.databind.JsonNode;

public record SavedGameRequest(
        String saveName,
        String gameMode,
        String currentTurn,
        JsonNode boardState,
        JsonNode lastMove,
        JsonNode moveHistory,
        String aiDifficulty,
        Long matchId
) {}
