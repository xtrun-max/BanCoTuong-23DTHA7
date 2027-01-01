
package com.kydaotranhhung.backend.entity;

import java.time.LocalDateTime;

import tools.jackson.databind.JsonNode;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "matches")
public class ChessMatch {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "room_id", nullable = false)
    private Room room;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "red_user_id", nullable = false)
    private User redUser;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "black_user_id", nullable = false)
    private User blackUser;

    @Column(name = "match_status", nullable = false, length = 20)
    private String matchStatus = "PLAYING";

    @Column(name = "current_turn", nullable = false, length = 5)
    private String currentTurn = "RED";

    @Column(name = "initial_time_seconds", nullable = false)
    private Integer initialTimeSeconds;

    @Column(name = "increment_seconds", nullable = false)
    private Integer incrementSeconds = 0;

    @Column(name = "red_remaining_ms", nullable = false)
    private Long redRemainingMs;

    @Column(name = "black_remaining_ms", nullable = false)
    private Long blackRemainingMs;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "board_state", nullable = false, columnDefinition = "json")
    private JsonNode boardState;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "winner_user_id")
    private User winnerUser;

    @Column(name = "end_reason", length = 30)
    private String endReason;

    @Column(name = "red_rematch_requested", nullable = false)
    private boolean redRematchRequested = false;

    @Column(name = "black_rematch_requested", nullable = false)
    private boolean blackRematchRequested = false;

    @Column(name = "move_count", nullable = false)
    private Integer moveCount = 0;

    @Column(name = "started_at", nullable = false)
    private LocalDateTime startedAt;

    @Column(name = "turn_started_at", nullable = false)
    private LocalDateTime turnStartedAt;

    @Column(name = "last_move_at")
    private LocalDateTime lastMoveAt;

    @Column(name = "ended_at")
    private LocalDateTime endedAt;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();

        if (matchStatus == null) matchStatus = "PLAYING";
        if (currentTurn == null) currentTurn = "RED";
        if (incrementSeconds == null) incrementSeconds = 0;
        if (moveCount == null) moveCount = 0;
        if (startedAt == null) startedAt = now;
        if (turnStartedAt == null) turnStartedAt = startedAt;
        if (createdAt == null) createdAt = now;
        if (updatedAt == null) updatedAt = now;
    }

    // Màu của bên đang đề nghị hòa (RED / BLACK), null nếu không có
    @Column(name = "draw_offered_by", length = 5)
    private String drawOfferedBy;

    // ELO trước trận và biến động ELO sau trận
    @Column(name = "red_rating_before")
    private Integer redRatingBefore;

    @Column(name = "black_rating_before")
    private Integer blackRatingBefore;

    @Column(name = "red_rating_change")
    private Integer redRatingChange;

    @Column(name = "black_rating_change")
    private Integer blackRatingChange;

    public String getDrawOfferedBy() {
        return drawOfferedBy;
    }

    public void setDrawOfferedBy(String drawOfferedBy) {
        this.drawOfferedBy = drawOfferedBy;
    }

    public Integer getRedRatingBefore() {
        return redRatingBefore;
    }

    public void setRedRatingBefore(Integer redRatingBefore) {
        this.redRatingBefore = redRatingBefore;
    }

    public Integer getBlackRatingBefore() {
        return blackRatingBefore;
    }

    public void setBlackRatingBefore(Integer blackRatingBefore) {
        this.blackRatingBefore = blackRatingBefore;
    }

    public Integer getRedRatingChange() {
        return redRatingChange;
    }

    public void setRedRatingChange(Integer redRatingChange) {
        this.redRatingChange = redRatingChange;
    }

    public Integer getBlackRatingChange() {
        return blackRatingChange;
    }

    public void setBlackRatingChange(Integer blackRatingChange) {
        this.blackRatingChange = blackRatingChange;
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public Room getRoom() {
        return room;
    }

    public void setRoom(Room room) {
        this.room = room;
    }

    public User getRedUser() {
        return redUser;
    }

    public void setRedUser(User redUser) {
        this.redUser = redUser;
    }

    public User getBlackUser() {
        return blackUser;
    }

    public void setBlackUser(User blackUser) {
        this.blackUser = blackUser;
    }

    public String getMatchStatus() {
        return matchStatus;
    }

    public void setMatchStatus(String matchStatus) {
        this.matchStatus = matchStatus;
    }

    public String getCurrentTurn() {
        return currentTurn;
    }

    public void setCurrentTurn(String currentTurn) {
        this.currentTurn = currentTurn;
    }

    public Integer getInitialTimeSeconds() {
        return initialTimeSeconds;
    }

    public void setInitialTimeSeconds(Integer initialTimeSeconds) {
        this.initialTimeSeconds = initialTimeSeconds;
    }

    public Integer getIncrementSeconds() {
        return incrementSeconds;
    }

    public void setIncrementSeconds(Integer incrementSeconds) {
        this.incrementSeconds = incrementSeconds;
    }

    public Long getRedRemainingMs() {
        return redRemainingMs;
    }

    public void setRedRemainingMs(Long redRemainingMs) {
        this.redRemainingMs = redRemainingMs;
    }

    public Long getBlackRemainingMs() {
        return blackRemainingMs;
    }

    public void setBlackRemainingMs(Long blackRemainingMs) {
        this.blackRemainingMs = blackRemainingMs;
    }

    public JsonNode getBoardState() {
        return boardState;
    }

    public void setBoardState(JsonNode boardState) {
        this.boardState = boardState;
    }

    public User getWinnerUser() {
        return winnerUser;
    }

    public void setWinnerUser(User winnerUser) {
        this.winnerUser = winnerUser;
    }

    public String getEndReason() {
        return endReason;
    }

    public void setEndReason(String endReason) {
        this.endReason = endReason;
    }

    public Integer getMoveCount() {
        return moveCount;
    }

    public void setMoveCount(Integer moveCount) {
        this.moveCount = moveCount;
    }

    public LocalDateTime getStartedAt() {
        return startedAt;
    }

    public void setStartedAt(LocalDateTime startedAt) {
        this.startedAt = startedAt;
    }

    public LocalDateTime getTurnStartedAt() {
        return turnStartedAt;
    }

    public void setTurnStartedAt(LocalDateTime turnStartedAt) {
        this.turnStartedAt = turnStartedAt;
    }

    public LocalDateTime getLastMoveAt() {
        return lastMoveAt;
    }

    public void setLastMoveAt(LocalDateTime lastMoveAt) {
        this.lastMoveAt = lastMoveAt;
    }

    public LocalDateTime getEndedAt() {
        return endedAt;
    }

    public void setEndedAt(LocalDateTime endedAt) {
        this.endedAt = endedAt;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public boolean isRedRematchRequested() {
        return redRematchRequested;
    }

    public void setRedRematchRequested(boolean redRematchRequested) {
        this.redRematchRequested = redRematchRequested;
    }

    public boolean isBlackRematchRequested() {
        return blackRematchRequested;
    }

    public void setBlackRematchRequested(boolean blackRematchRequested) {
        this.blackRematchRequested = blackRematchRequested;
    }
}
