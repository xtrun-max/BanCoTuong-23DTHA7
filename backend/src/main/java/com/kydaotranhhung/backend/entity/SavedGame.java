package com.kydaotranhhung.backend.entity;

import java.time.LocalDateTime;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import tools.jackson.databind.JsonNode;

@Entity
@Table(name = "saved_games")
public class SavedGame {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "match_id")
    private ChessMatch match;

    @Column(name = "save_name", nullable = false, length = 100)
    private String saveName;

    @Column(name = "game_mode", nullable = false, length = 20)
    private String gameMode;

    @Column(name = "current_turn", nullable = false, length = 5)
    private String currentTurn = "RED";

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "board_state", nullable = false, columnDefinition = "json")
    private JsonNode boardState;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "last_move", columnDefinition = "json")
    private JsonNode lastMove;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "move_history", nullable = false, columnDefinition = "json")
    private JsonNode moveHistory;

    @Column(name = "ai_difficulty", length = 20)
    private String aiDifficulty;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        if (currentTurn == null) {
            currentTurn = "RED";
        }
        if (createdAt == null) {
            createdAt = now;
        }
        if (updatedAt == null) {
            updatedAt = now;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public ChessMatch getMatch() {
        return match;
    }

    public void setMatch(ChessMatch match) {
        this.match = match;
    }

    public String getSaveName() {
        return saveName;
    }

    public void setSaveName(String saveName) {
        this.saveName = saveName;
    }

    public String getGameMode() {
        return gameMode;
    }

    public void setGameMode(String gameMode) {
        this.gameMode = gameMode;
    }

    public String getCurrentTurn() {
        return currentTurn;
    }

    public void setCurrentTurn(String currentTurn) {
        this.currentTurn = currentTurn;
    }

    public JsonNode getBoardState() {
        return boardState;
    }

    public void setBoardState(JsonNode boardState) {
        this.boardState = boardState;
    }

    public JsonNode getLastMove() {
        return lastMove;
    }

    public void setLastMove(JsonNode lastMove) {
        this.lastMove = lastMove;
    }

    public JsonNode getMoveHistory() {
        return moveHistory;
    }

    public void setMoveHistory(JsonNode moveHistory) {
        this.moveHistory = moveHistory;
    }

    public String getAiDifficulty() {
        return aiDifficulty;
    }

    public void setAiDifficulty(String aiDifficulty) {
        this.aiDifficulty = aiDifficulty;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }
}
