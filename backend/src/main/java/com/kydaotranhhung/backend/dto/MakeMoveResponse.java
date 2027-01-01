
package com.kydaotranhhung.backend.dto;

public record MakeMoveResponse(
    MatchResponse match,
    Integer moveNumber,
    String playerColor,
    Integer fromRow,
    Integer fromCol,
    Integer toRow,
    Integer toCol,
    String pieceType,
    String pieceLabel,
    String capturedPieceType,
    String capturedPieceLabel,
    Long moveDurationMs,
    boolean check,
    String message
) {}
