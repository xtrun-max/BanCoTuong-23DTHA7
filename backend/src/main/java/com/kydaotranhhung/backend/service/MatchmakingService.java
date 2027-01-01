package com.kydaotranhhung.backend.service;

import java.time.Duration;
import java.time.Instant;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.kydaotranhhung.backend.dto.CreateRoomRequest;
import com.kydaotranhhung.backend.entity.Room;
import com.kydaotranhhung.backend.entity.RoomMember;
import com.kydaotranhhung.backend.entity.User;
import com.kydaotranhhung.backend.repository.RoomMemberRepository;

@Service
public class MatchmakingService {

    public record QueueEntry(
            Long userId,
            String username,
            String displayName,
            int eloRating,
            int timeLimitSeconds,
            int incrementSeconds,
            Instant joinedAt
    ) {}

    public record MatchmakingStatusResponse(
            String status,        // IDLE | SEARCHING | MATCHED
            String roomCode,
            String opponentDisplayName,
            int timeLimitSeconds,
            int incrementSeconds,
            long waitingSeconds,
            int queueSize
    ) {}

    private final UserService userService;
    private final RoomService roomService;
    private final RoomMemberService roomMemberService;
    private final RoomMemberRepository roomMemberRepository;
    private final MatchService matchService;
    private final RoomRealtimeService roomRealtimeService;

    private final Map<Long, QueueEntry> queue = new LinkedHashMap<>();
    private final Map<Long, MatchmakingStatusResponse> recentMatches = new LinkedHashMap<>();

    public MatchmakingService(
            UserService userService,
            RoomService roomService,
            RoomMemberService roomMemberService,
            RoomMemberRepository roomMemberRepository,
            MatchService matchService,
            RoomRealtimeService roomRealtimeService) {
        this.userService = userService;
        this.roomService = roomService;
        this.roomMemberService = roomMemberService;
        this.roomMemberRepository = roomMemberRepository;
        this.matchService = matchService;
        this.roomRealtimeService = roomRealtimeService;
    }

    @Transactional
    public synchronized MatchmakingStatusResponse joinQueue(
            String username,
            Integer timeLimitSeconds,
            Integer incrementSeconds) {

        User user = userService.findByUsername(username);
        int timeLimit = (timeLimitSeconds == null || timeLimitSeconds <= 0) ? 600 : timeLimitSeconds;
        int increment = (incrementSeconds == null || incrementSeconds < 0) ? 0 : incrementSeconds;

        recentMatches.remove(user.getId());
        queue.remove(user.getId());

        // Tìm đối thủ cùng mức thời gian trong hàng đợi (ưu tiên chênh lệch ELO nhỏ nhất)
        QueueEntry opponent = findBestOpponent(user.getId(), user.getEloRating(), timeLimit, increment);

        if (opponent != null) {
            queue.remove(opponent.userId());

            // Tạo phòng công khai cho trận ghép nhanh
            String roomName = "Ghép nhanh: " + opponent.displayName() + " vs " + user.getDisplayName();
            if (roomName.length() > 100) {
                roomName = roomName.substring(0, 100);
            }

            Room room = roomService.createRoom(
                    opponent.userId(),
                    new CreateRoomRequest(roomName, "PUBLIC", timeLimit, increment, null)
            );

            roomMemberService.joinRoom(room.getRoomCode(), user.getId(), null);

            // Đánh dấu cả hai đã sẵn sàng và bắt đầu trận ngay
            for (RoomMember member : roomMemberRepository.findByRoom_Id(room.getId())) {
                member.setReady(true);
                roomMemberRepository.save(member);
            }

            matchService.startMatchIfReady(room.getId());

            // Lưu trạng thái MATCHED cho cả 2 và đẩy realtime qua WebSocket
            MatchmakingStatusResponse forOpponent = new MatchmakingStatusResponse(
                    "MATCHED", room.getRoomCode(), user.getDisplayName(), timeLimit, increment, 0L, queue.size()
            );
            MatchmakingStatusResponse forCurrent = new MatchmakingStatusResponse(
                    "MATCHED", room.getRoomCode(), opponent.displayName(), timeLimit, increment, 0L, queue.size()
            );

            recentMatches.put(opponent.userId(), forOpponent);
            recentMatches.put(user.getId(), forCurrent);

            roomRealtimeService.publishMatchFound(
                    opponent.username(), room.getRoomCode(), user.getDisplayName(), timeLimit
            );
            roomRealtimeService.publishMatchFound(
                    user.getUsername(), room.getRoomCode(), opponent.displayName(), timeLimit
            );

            return forCurrent;
        }

        QueueEntry entry = new QueueEntry(
                user.getId(),
                user.getUsername(),
                user.getDisplayName(),
                user.getEloRating(),
                timeLimit,
                increment,
                Instant.now()
        );
        queue.put(user.getId(), entry);

        return new MatchmakingStatusResponse(
                "SEARCHING", null, null, timeLimit, increment, 0L, queue.size()
        );
    }

    public synchronized MatchmakingStatusResponse leaveQueue(String username) {
        User user = userService.findByUsername(username);
        queue.remove(user.getId());
        recentMatches.remove(user.getId());
        return new MatchmakingStatusResponse(
                "IDLE", null, null, 600, 0, 0L, queue.size()
        );
    }

    public synchronized MatchmakingStatusResponse getStatus(String username) {
        User user = userService.findByUsername(username);

        MatchmakingStatusResponse matched = recentMatches.remove(user.getId());
        if (matched != null) {
            return matched;
        }

        QueueEntry entry = queue.get(user.getId());
        if (entry != null) {
            long waited = Math.max(0L, Duration.between(entry.joinedAt(), Instant.now()).getSeconds());
            return new MatchmakingStatusResponse(
                    "SEARCHING",
                    null,
                    null,
                    entry.timeLimitSeconds(),
                    entry.incrementSeconds(),
                    waited,
                    queue.size()
            );
        }

        return new MatchmakingStatusResponse(
                "IDLE", null, null, 600, 0, 0L, queue.size()
        );
    }

    private QueueEntry findBestOpponent(
            Long currentUserId,
            int currentElo,
            int timeLimit,
            int increment) {

        Instant now = Instant.now();
        QueueEntry best = null;
        int bestDiff = Integer.MAX_VALUE;

        Iterator<Map.Entry<Long, QueueEntry>> it = queue.entrySet().iterator();
        while (it.hasNext()) {
            QueueEntry candidate = it.next().getValue();
            // Tự động loại bỏ entry quá cũ (> 10 phút)
            if (Duration.between(candidate.joinedAt(), now).toMinutes() >= 10) {
                it.remove();
                continue;
            }
            if (candidate.userId().equals(currentUserId)) {
                continue;
            }
            if (candidate.timeLimitSeconds() != timeLimit || candidate.incrementSeconds() != increment) {
                continue;
            }
            int diff = Math.abs(candidate.eloRating() - currentElo);
            if (diff < bestDiff) {
                bestDiff = diff;
                best = candidate;
            }
        }
        return best;
    }
}
