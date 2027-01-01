
package com.kydaotranhhung.backend.entity;

import java.time.LocalDateTime;

import jakarta.persistence.*;

@Entity
@Table(
    name = "moves",
    uniqueConstraints = {
        @UniqueConstraint(
            name = "uk_moves_match_number",
            columnNames = {"match_id", "move_number"}
        )
    }
)
public class Move {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "match_id", nullable = false)
    private ChessMatch chessMatch;

    @Column(name = "move_number", nullable = false)
    private Integer moveNumber;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "player_user_id", nullable = false)
    private User player;

    @Column(name = "player_color", nullable = false, length = 5)
    private String playerColor;

    @Column(name = "piece_type", nullable = false, length = 20)
    private String pieceType;

    @Column(name = "piece_label", nullable = false, length = 10)
    private String pieceLabel;

    // MySQL: TINYINT UNSIGNED
    @Column(name = "from_row", nullable = false)
    private Byte fromRow;

    @Column(name = "from_col", nullable = false)
    private Byte fromCol;

    @Column(name = "to_row", nullable = false)
    private Byte toRow;

    @Column(name = "to_col", nullable = false)
    private Byte toCol;

    @Column(name = "captured_piece_type", length = 20)
    private String capturedPieceType;

    @Column(name = "captured_piece_label", length = 10)
    private String capturedPieceLabel;

    @Column(name = "move_duration_ms", nullable = false)
    private Long moveDurationMs = 0L;

    @Column(name = "moved_at", nullable = false)
    private LocalDateTime movedAt;

    // Nước đi này có chiếu tướng đối phương hay không
    @Column(name = "gives_check", nullable = false)
    private boolean givesCheck = false;

    // Khóa thế cờ sau nước đi (90 ô + bên đi tiếp) để phát hiện lặp nước
    @Column(name = "position_key", length = 91)
    private String positionKey;

    public boolean isGivesCheck() {
        return givesCheck;
    }

    public void setGivesCheck(boolean givesCheck) {
        this.givesCheck = givesCheck;
    }

    public String getPositionKey() {
        return positionKey;
    }

    public void setPositionKey(String positionKey) {
        this.positionKey = positionKey;
    }

    @PrePersist
    protected void onCreate() {
        if (moveDurationMs == null) {
            moveDurationMs = 0L;
        }

        if (movedAt == null) {
            movedAt = LocalDateTime.now();
        }
    }

    public Long getId() {
        return id;
    }

    public ChessMatch getChessMatch() {
        return chessMatch;
    }

    public void setChessMatch(ChessMatch chessMatch) {
        this.chessMatch = chessMatch;
    }

    public Integer getMoveNumber() {
        return moveNumber;
    }

    public void setMoveNumber(Integer moveNumber) {
        this.moveNumber = moveNumber;
    }

    public User getPlayer() {
        return player;
    }

    public void setPlayer(User player) {
        this.player = player;
    }

    public String getPlayerColor() {
        return playerColor;
    }

    public void setPlayerColor(String playerColor) {
        this.playerColor = playerColor;
    }

    public String getPieceType() {
        return pieceType;
    }

    public void setPieceType(String pieceType) {
        this.pieceType = pieceType;
    }

    public String getPieceLabel() {
        return pieceLabel;
    }

    public void setPieceLabel(String pieceLabel) {
        this.pieceLabel = pieceLabel;
    }

    public Byte getFromRow() {
        return fromRow;
    }

    public void setFromRow(Byte fromRow) {
        this.fromRow = fromRow;
    }

    public Byte getFromCol() {
        return fromCol;
    }

    public void setFromCol(Byte fromCol) {
        this.fromCol = fromCol;
    }

    public Byte getToRow() {
        return toRow;
    }

    public void setToRow(Byte toRow) {
        this.toRow = toRow;
    }

    public Byte getToCol() {
        return toCol;
    }

    public void setToCol(Byte toCol) {
        this.toCol = toCol;
    }

    public String getCapturedPieceType() {
        return capturedPieceType;
    }

    public void setCapturedPieceType(String capturedPieceType) {
        this.capturedPieceType = capturedPieceType;
    }

    public String getCapturedPieceLabel() {
        return capturedPieceLabel;
    }

    public void setCapturedPieceLabel(String capturedPieceLabel) {
        this.capturedPieceLabel = capturedPieceLabel;
    }

    public Long getMoveDurationMs() {
        return moveDurationMs;
    }

    public void setMoveDurationMs(Long moveDurationMs) {
        this.moveDurationMs = moveDurationMs;
    }

    public LocalDateTime getMovedAt() {
        return movedAt;
    }
}
