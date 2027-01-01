package com.kydaotranhhung.backend.dto;

import java.time.LocalDateTime;

import com.kydaotranhhung.backend.entity.Move;

public record MoveResponse(
        Long id,
        Integer moveNumber,
        Long playerUserId,
        String playerColor,
        String pieceType,
        String pieceLabel,
        Integer fromRow,
        Integer fromCol,
        Integer toRow,
        Integer toCol,
        String capturedPieceType,
        String capturedPieceLabel,
        Long moveDurationMs,
        boolean givesCheck,
        LocalDateTime movedAt
) {
    public static MoveResponse from(Move move) {
        return new MoveResponse(
                move.getId(),
                move.getMoveNumber(),
                move.getPlayer().getId(),
                move.getPlayerColor(),
                move.getPieceType(),
                move.getPieceLabel(),
                move.getFromRow().intValue(),
                move.getFromCol().intValue(),
                move.getToRow().intValue(),
                move.getToCol().intValue(),
                move.getCapturedPieceType(),
                move.getCapturedPieceLabel(),
                move.getMoveDurationMs(),
                move.isGivesCheck(),
                move.getMovedAt()
        );
    }
}
