package com.kydaotranhhung.backend.service;

import java.security.Principal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Service;
import org.springframework.web.socket.messaging.SessionConnectedEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

import com.kydaotranhhung.backend.entity.ChessMatch;
import com.kydaotranhhung.backend.repository.ChessMatchRepository;

@Service
public class MatchDisconnectService {

    public static final long DISCONNECT_GRACE_SECONDS = 60L;

    private static final Logger log =
            LoggerFactory.getLogger(MatchDisconnectService.class);

    public record PendingDisconnect(
            Long roomId,
            String roomCode,
            Long matchId,
            Long userId,
            String playerColor,
            Instant deadline
    ) {}

    private final ChessMatchRepository chessMatchRepository;
    private final RoomRealtimeService roomRealtimeService;

    // userId -> tập sessionId đang kết nối WebSocket
    private final Map<Long, Set<String>> activeSessions = new ConcurrentHashMap<>();

    // key = matchId + ":" + userId -> thông tin chờ kết nối lại
    private final Map<String, PendingDisconnect> pendingDisconnects = new ConcurrentHashMap<>();

    public MatchDisconnectService(
            ChessMatchRepository chessMatchRepository,
            RoomRealtimeService roomRealtimeService) {

        this.chessMatchRepository = chessMatchRepository;
        this.roomRealtimeService = roomRealtimeService;
    }

    @EventListener
    public void onSessionConnected(SessionConnectedEvent event) {
        StompHeaderAccessor accessor = StompHeaderAccessor.wrap(event.getMessage());
        Long userId = extractUserId(accessor.getUser());
        String sessionId = accessor.getSessionId();
        if (userId == null || sessionId == null) {
            return;
        }

        activeSessions
                .computeIfAbsent(userId, k -> ConcurrentHashMap.newKeySet())
                .add(sessionId);

        // Hủy đếm ngược mất kết nối nếu người chơi vừa kết nối lại kịp
        pendingDisconnects.entrySet().removeIf(entry -> {
            PendingDisconnect pd = entry.getValue();
            if (pd.userId().equals(userId)) {
                log.info("Người chơi userId={} đã kết nối lại phòng {}", userId, pd.roomCode());
                roomRealtimeService.publishDisconnectStatus(
                        pd.roomCode(),
                        userId,
                        pd.playerColor(),
                        false,
                        0L
                );
                return true;
            }
            return false;
        });
    }

    @EventListener
    public void onSessionDisconnected(SessionDisconnectEvent event) {
        StompHeaderAccessor accessor = StompHeaderAccessor.wrap(event.getMessage());
        Long userId = extractUserId(accessor.getUser());
        String sessionId = accessor.getSessionId();
        if (userId == null || sessionId == null) {
            return;
        }

        Set<String> sessions = activeSessions.get(userId);
        if (sessions != null) {
            sessions.remove(sessionId);
            if (!sessions.isEmpty()) {
                // Người dùng vẫn còn kết nối WebSocket khác (ví dụ tab khác)
                return;
            }
            activeSessions.remove(userId, sessions);
        }

        // Kiểm tra xem người dùng có đang trong trận PLAYING nào không
        List<ChessMatch> playingMatches =
                chessMatchRepository.findPlayingMatchesByUserId(userId);

        Instant deadline = Instant.now().plusSeconds(DISCONNECT_GRACE_SECONDS);

        for (ChessMatch match : playingMatches) {
            String color = match.getRedUser().getId().equals(userId) ? "RED" : "BLACK";
            String roomCode = match.getRoom().getRoomCode();
            String key = match.getId() + ":" + userId;

            PendingDisconnect pd = new PendingDisconnect(
                    match.getRoom().getId(),
                    roomCode,
                    match.getId(),
                    userId,
                    color,
                    deadline
            );

            pendingDisconnects.put(key, pd);

            log.info(
                    "Người chơi userId={} ({}) mất kết nối ở phòng {}, chờ {}s",
                    userId, color, roomCode, DISCONNECT_GRACE_SECONDS
            );

            roomRealtimeService.publishDisconnectStatus(
                    roomCode,
                    userId,
                    color,
                    true,
                    DISCONNECT_GRACE_SECONDS
            );
        }
    }

    public List<PendingDisconnect> drainExpiredDisconnects() {
        Instant now = Instant.now();
        List<PendingDisconnect> expired = new ArrayList<>();

        pendingDisconnects.entrySet().removeIf(entry -> {
            PendingDisconnect pd = entry.getValue();
            if (!pd.deadline().isAfter(now)) {
                expired.add(pd);
                return true;
            }
            return false;
        });

        return expired;
    }

    public void clearMatch(Long matchId) {
        if (matchId == null) {
            return;
        }
        String prefix = matchId + ":";
        pendingDisconnects.keySet().removeIf(k -> k.startsWith(prefix));
    }

    private Long extractUserId(Principal principal) {
        if (!(principal instanceof JwtAuthenticationToken auth)) {
            return null;
        }
        Object raw = auth.getToken().getClaims().get("userId");
        if (raw instanceof Number number) {
            return number.longValue();
        }
        return null;
    }
}
