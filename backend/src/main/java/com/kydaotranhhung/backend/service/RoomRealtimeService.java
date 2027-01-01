package com.kydaotranhhung.backend.service;

import java.util.HashMap;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import com.kydaotranhhung.backend.dto.ChatMessageResponse;
import com.kydaotranhhung.backend.dto.MatchResponse;

@Service
public class RoomRealtimeService {

    private static final Logger log =
            LoggerFactory.getLogger(RoomRealtimeService.class);

    private final SimpMessagingTemplate messagingTemplate;

    public RoomRealtimeService(SimpMessagingTemplate messagingTemplate) {
        this.messagingTemplate = messagingTemplate;
    }

    public void publishMatchUpdate(
            String roomCode,
            MatchResponse match,
            String eventType,
            String message) {

        if (roomCode == null || match == null) {
            return;
        }

        Map<String, Object> payload = new HashMap<>();
        payload.put("eventType", eventType);
        payload.put("message", message);
        payload.put("match", match);

        String destination = "/topic/rooms/" + roomCode.toUpperCase() + "/match";
        sendAfterCommit(() -> messagingTemplate.convertAndSend(destination, (Object) payload));
    }

    public void publishDisconnectStatus(
            String roomCode,
            Long userId,
            String playerColor,
            boolean disconnected,
            long graceSeconds) {

        if (roomCode == null) {
            return;
        }

        Map<String, Object> payload = new HashMap<>();
        payload.put("eventType", disconnected ? "PLAYER_DISCONNECTED" : "PLAYER_RECONNECTED");
        payload.put("userId", userId);
        payload.put("playerColor", playerColor);
        payload.put("disconnected", disconnected);
        payload.put("graceSeconds", graceSeconds);

        String destination = "/topic/rooms/" + roomCode.toUpperCase() + "/match";
        sendAfterCommit(() -> messagingTemplate.convertAndSend(destination, (Object) payload));
    }

    public void publishLobbyUpdate(String roomCode, String eventType) {
        if (roomCode == null) {
            return;
        }

        Map<String, Object> payload = Map.of(
                "eventType", eventType,
                "roomCode", roomCode.toUpperCase()
        );

        String destination = "/topic/rooms/" + roomCode.toUpperCase() + "/lobby";
        sendAfterCommit(() -> messagingTemplate.convertAndSend(destination, (Object) payload));
    }

    public void publishChatMessage(String roomCode, ChatMessageResponse chatMessage) {
        if (roomCode == null || chatMessage == null) {
            return;
        }

        String destination = "/topic/rooms/" + roomCode.toUpperCase() + "/chat";
        sendAfterCommit(() -> messagingTemplate.convertAndSend(destination, chatMessage));
    }

    public void publishMatchFound(
            String username,
            String roomCode,
            String opponentDisplayName,
            int timeLimitSeconds) {

        if (username == null || roomCode == null) {
            return;
        }

        Map<String, Object> payload = Map.of(
                "eventType", "MATCH_FOUND",
                "roomCode", roomCode,
                "opponentDisplayName", opponentDisplayName != null ? opponentDisplayName : "",
                "timeLimitSeconds", timeLimitSeconds
        );

        sendAfterCommit(() -> messagingTemplate.convertAndSendToUser(
                username,
                "/queue/matchmaking",
                payload
        ));
    }

    private void sendAfterCommit(Runnable action) {
        Runnable safeAction = () -> {
            try {
                action.run();
            } catch (RuntimeException ex) {
                log.warn("Không thể gửi thông điệp WebSocket: {}", ex.getMessage());
            }
        };

        if (TransactionSynchronizationManager.isActualTransactionActive()) {
            TransactionSynchronizationManager.registerSynchronization(
                    new TransactionSynchronization() {
                        @Override
                        public void afterCommit() {
                            safeAction.run();
                        }
                    }
            );
        } else {
            safeAction.run();
        }
    }
}
