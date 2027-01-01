package com.kydaotranhhung.backend.service;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.stereotype.Service;

import tools.jackson.databind.JsonNode;

/**
 * Quản lý trạng thái tương tác trong trận theo yêu cầu Jira (BAN-29, BAN-30, BAN-32, BAN-33):
 * - Xin đi lại (Undo): lưu snapshot bàn cờ trước nước đi gần nhất và yêu cầu Undo đang chờ đối thủ duyệt.
 * - Đếm lượt quá 15 giây (Auto-pass turn): theo dõi số lần bỏ lượt liên tiếp (3 lần liên tiếp -> xử thua AFK).
 */
@Service
public class MatchInteractionService {

    public static final int TURN_LIMIT_SECONDS = 15;
    public static final long TURN_LIMIT_MS = TURN_LIMIT_SECONDS * 1000L;
    public static final int MAX_CONSECUTIVE_TURN_PASSES = 3;

    public record LastMoveSnapshot(
            int moveNumber,
            String movedByColor,
            JsonNode boardBeforeMove,
            long redRemainingBeforeMs,
            long blackRemainingBeforeMs
    ) {}

    private final Map<Long, LastMoveSnapshot> lastMoveSnapshots = new ConcurrentHashMap<>();
    private final Map<Long, String> pendingUndoByMatch = new ConcurrentHashMap<>();
    private final Map<Long, int[]> consecutivePassesByMatch = new ConcurrentHashMap<>(); // [redPasses, blackPasses]

    public void recordMoveSnapshot(
            Long matchId,
            int moveNumber,
            String movedByColor,
            JsonNode boardBeforeMove,
            long redRemainingBeforeMs,
            long blackRemainingBeforeMs) {

        lastMoveSnapshots.put(
                matchId,
                new LastMoveSnapshot(
                        moveNumber,
                        movedByColor,
                        boardBeforeMove.deepCopy(),
                        redRemainingBeforeMs,
                        blackRemainingBeforeMs
                )
        );
        pendingUndoByMatch.remove(matchId);
        resetConsecutivePasses(matchId, movedByColor);
    }

    public LastMoveSnapshot getLastMoveSnapshot(Long matchId) {
        return lastMoveSnapshots.get(matchId);
    }

    public void clearLastMoveSnapshot(Long matchId) {
        lastMoveSnapshots.remove(matchId);
    }

    public String getUndoOfferedBy(Long matchId) {
        return pendingUndoByMatch.get(matchId);
    }

    public void setUndoOfferedBy(Long matchId, String color) {
        if (color == null) {
            pendingUndoByMatch.remove(matchId);
        } else {
            pendingUndoByMatch.put(matchId, color);
        }
    }

    public int incrementConsecutivePass(Long matchId, String playerColor) {
        int[] counts = consecutivePassesByMatch.computeIfAbsent(matchId, k -> new int[]{0, 0});
        int idx = "RED".equalsIgnoreCase(playerColor) ? 0 : 1;
        counts[idx]++;
        pendingUndoByMatch.remove(matchId);
        return counts[idx];
    }

    public void resetConsecutivePasses(Long matchId, String playerColor) {
        int[] counts = consecutivePassesByMatch.get(matchId);
        if (counts != null) {
            int idx = "RED".equalsIgnoreCase(playerColor) ? 0 : 1;
            counts[idx] = 0;
        }
    }

    public void clearMatch(Long matchId) {
        if (matchId == null) {
            return;
        }
        lastMoveSnapshots.remove(matchId);
        pendingUndoByMatch.remove(matchId);
        consecutivePassesByMatch.remove(matchId);
    }
}
