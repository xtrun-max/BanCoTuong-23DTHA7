package com.kydaotranhhung.backend.service;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.kydaotranhhung.backend.dto.MatchResponse;
import com.kydaotranhhung.backend.dto.RoomActionResponse;
import com.kydaotranhhung.backend.dto.RoomLobbyResponse;
import com.kydaotranhhung.backend.dto.RoomMemberLobbyResponse;
import com.kydaotranhhung.backend.dto.RoomResponse;
import com.kydaotranhhung.backend.dto.UpdateRoomRequest;
import com.kydaotranhhung.backend.entity.ChessMatch;
import com.kydaotranhhung.backend.entity.Room;
import com.kydaotranhhung.backend.entity.RoomMember;
import com.kydaotranhhung.backend.entity.User;
import com.kydaotranhhung.backend.repository.RoomMemberRepository;
import com.kydaotranhhung.backend.repository.RoomRepository;

@Service
public class RoomManagementService {

    private final RoomRepository roomRepository;
    private final RoomMemberRepository roomMemberRepository;
    private final PasswordEncoder passwordEncoder;
    private final MatchService matchService;
    private final RoomRealtimeService roomRealtimeService;

    private static final int MAX_BCRYPT_BYTES = 72;

    public RoomManagementService(
            RoomRepository roomRepository,
            RoomMemberRepository roomMemberRepository,
            PasswordEncoder passwordEncoder,
            MatchService matchService,
            RoomRealtimeService roomRealtimeService) {

        this.roomRepository = roomRepository;
        this.roomMemberRepository = roomMemberRepository;
        this.passwordEncoder = passwordEncoder;
        this.matchService = matchService;
        this.roomRealtimeService = roomRealtimeService;
    }

    // ========================================================
    // 1. RỜI PHÒNG
    // ========================================================

    @Transactional
    public RoomActionResponse leaveRoom(
            String roomCode,
            Long userId) {

        Room room = findRoom(roomCode);

        if (userId == null) {
            throw new IllegalArgumentException(
                    "Người chơi không hợp lệ");
        }

        roomMemberRepository
                .findByRoom_IdAndUser_Id(room.getId(), userId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Bạn không phải thành viên của phòng này"));

        boolean isHost =
                room.getCreator().getId().equals(userId);

        List<RoomMember> members =
                roomMemberRepository.findByRoom_Id(room.getId());

        if ("PLAYING".equalsIgnoreCase(room.getRoomStatus())) {

            if (!isHost) {
                throw new IllegalArgumentException(
                        "Trận đấu đang diễn ra. "
                        + "Bạn không thể rời phòng lúc này. "
                        + "Hãy sử dụng chức năng đầu hàng "
                        + "hoặc ngắt kết nối.");
            }

            User nextHost = findOtherMember(members, userId);

            if (nextHost == null) {
                throw new IllegalStateException(
                        "Không tìm thấy thành viên để chuyển quyền chủ phòng");
            }

            room.setCreator(nextHost);

            Room savedRoom = roomRepository.save(room);

            return buildResponse(
                    savedRoom,
                    "Đã chuyển quyền chủ phòng cho "
                    + nextHost.getUsername()
                    + ". Trận đấu vẫn tiếp tục và bạn vẫn là người chơi.",
                    true
            );
        }

        requireWaitingRoom(room);

        if (isHost) {

            User nextHost = findOtherMember(members, userId);

            if (nextHost != null) {
                room.setCreator(nextHost);
                roomRepository.save(room);
            } else {
                room.setRoomStatus("CLOSED");
                roomRepository.save(room);
            }
        }

        roomMemberRepository.deleteByRoom_IdAndUser_Id(
                room.getId(), userId);

        resetReady(room.getId());
        roomRealtimeService.publishLobbyUpdate(room.getRoomCode(), "MEMBER_LEFT");

        Room updatedRoom = findRoom(room.getRoomCode());

        String message;

        if (isHost && "CLOSED".equalsIgnoreCase(
                updatedRoom.getRoomStatus())) {

            message = "Bạn là người cuối cùng rời phòng. Phòng đã được đóng.";

        } else if (isHost) {

            message = "Đã rời phòng và chuyển quyền chủ phòng thành công.";

        } else {

            message = "Đã rời phòng thành công.";
        }

        return buildResponse(updatedRoom, message, false);
    }

    // ========================================================
    // 2. ĐÓNG PHÒNG
    // ========================================================

    @Transactional
    public RoomActionResponse closeRoom(
            String roomCode,
            Long userId) {

        Room room = findRoom(roomCode);

        requireHost(room, userId);
        requireWaitingRoom(room);

        room.setRoomStatus("CLOSED");
        roomRepository.save(room);

        List<RoomMember> members =
                roomMemberRepository.findByRoom_Id(room.getId());

        roomMemberRepository.deleteAll(members);
        roomRealtimeService.publishLobbyUpdate(room.getRoomCode(), "ROOM_CLOSED");

        return buildResponse(
                room,
                "Đã đóng phòng thành công.",
                false
        );
    }

    // ========================================================
    // 3. CHỦ PHÒNG LOẠI THÀNH VIÊN
    // ========================================================

    @Transactional
    public RoomActionResponse kickMember(
            String roomCode,
            Long hostId,
            Long targetUserId) {

        Room room = findRoom(roomCode);

        requireHost(room, hostId);
        requireWaitingRoom(room);

        if (targetUserId == null) {
            throw new IllegalArgumentException(
                    "Người chơi cần loại không hợp lệ");
        }

        if (targetUserId.equals(hostId)) {
            throw new IllegalArgumentException(
                    "Chủ phòng không thể tự loại chính mình");
        }

        if (!roomMemberRepository.existsByRoom_IdAndUser_Id(
                room.getId(), targetUserId)) {

            throw new IllegalArgumentException(
                    "Người chơi không phải thành viên của phòng");
        }

        roomMemberRepository.deleteByRoom_IdAndUser_Id(
                room.getId(), targetUserId);

        resetReady(room.getId());
        roomRealtimeService.publishLobbyUpdate(room.getRoomCode(), "MEMBER_KICKED");

        Room updatedRoom = findRoom(room.getRoomCode());

        return buildResponse(
                updatedRoom,
                "Đã loại người chơi khỏi phòng thành công.",
                true
        );
    }

    // ========================================================
    // 4. CHỈNH SỬA THÔNG TIN PHÒNG
    // ========================================================

    @Transactional
    public RoomActionResponse updateRoom(
            String roomCode,
            Long hostId,
            UpdateRoomRequest request) {

        Room room = findRoom(roomCode);

        requireHost(room, hostId);
        requireWaitingRoom(room);

        if (request == null) {
            throw new IllegalArgumentException(
                    "Thông tin cập nhật không hợp lệ");
        }

        boolean hasChanges =
                request.roomName() != null
                || request.visibility() != null
                || request.timeLimitSeconds() != null
                || request.incrementSeconds() != null
                || request.password() != null;

        if (!hasChanges) {
            throw new IllegalArgumentException(
                    "Bạn chưa cung cấp thông tin cần cập nhật");
        }

        if (request.roomName() != null) {

            String roomName = request.roomName().trim();

            if (roomName.isEmpty() || roomName.length() > 100) {
                throw new IllegalArgumentException(
                        "Tên phòng không hợp lệ");
            }

            room.setRoomName(roomName);
        }

        if (request.visibility() != null) {

            String visibility = request.visibility()
                    .trim()
                    .toUpperCase(Locale.ROOT);

            if (!visibility.equals("PUBLIC")
                    && !visibility.equals("PRIVATE")) {

                throw new IllegalArgumentException(
                        "Chế độ phòng không hợp lệ");
            }

            room.setVisibility(visibility);
        }

        if (request.timeLimitSeconds() != null) {

            if (request.timeLimitSeconds() <= 0) {
                throw new IllegalArgumentException(
                        "Thời gian mỗi bên phải lớn hơn 0");
            }

            room.setTimeLimitSeconds(
                    request.timeLimitSeconds());
        }

        if (request.incrementSeconds() != null) {

            if (request.incrementSeconds() < 0) {
                throw new IllegalArgumentException(
                        "Thời gian cộng thêm không được âm");
            }

            room.setIncrementSeconds(
                    request.incrementSeconds());
        }

        if (request.password() != null) {
            room.setPasswordHash(
                    encodeRoomPassword(request.password()));
        }

        Room savedRoom = roomRepository.save(room);

        // Đổi cấu hình phòng thì yêu cầu các bên xác nhận lại.
        resetReady(room.getId());
        roomRealtimeService.publishLobbyUpdate(room.getRoomCode(), "ROOM_UPDATED");

        return buildResponse(
                savedRoom,
                "Cập nhật thông tin phòng thành công.",
                true
        );
    }

    // ========================================================
    // 5. XEM LOBBY VÀ DANH SÁCH THÀNH VIÊN
    // ========================================================

    @Transactional(readOnly = true)
    public RoomLobbyResponse getLobby(
            String roomCode,
            Long userId) {

        Room room = findRoom(roomCode);

        requireMember(room, userId);

        return buildLobbyResponse(room, userId);
    }

    // ========================================================
    // 6. ĐÁNH DẤU SẴN SÀNG
    // ========================================================

    @Transactional
    public RoomLobbyResponse setReady(
            String roomCode,
            Long userId,
            Boolean ready) {

        Room room = findRoom(roomCode);

        requireWaitingRoom(room);

        if (ready == null) {
            throw new IllegalArgumentException(
                    "Trạng thái sẵn sàng không hợp lệ");
        }

        RoomMember member = roomMemberRepository
                .findByRoom_IdAndUser_Id(room.getId(), userId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Bạn không phải thành viên của phòng này"));

        member.setReady(ready);

        roomMemberRepository.save(member);
        roomRealtimeService.publishLobbyUpdate(room.getRoomCode(), "READY_CHANGED");

        return buildLobbyResponse(room, userId);
    }

    // ========================================================
    // 7. CHỦ PHÒNG BẮT ĐẦU TRẬN ĐẤU
    // ========================================================

    @Transactional
    public MatchResponse startMatch(
            String roomCode,
            Long hostId) {

        Room room = findRoom(roomCode);

        requireHost(room, hostId);
        requireWaitingRoom(room);

        List<RoomMember> members =
                roomMemberRepository.findByRoom_Id(room.getId());

        if (members.size() != 2) {
            throw new IllegalArgumentException(
                    "Phòng phải có đủ hai người chơi mới được bắt đầu");
        }

        boolean allReady = members.stream()
                .allMatch(RoomMember::isReady);

        if (!allReady) {
            throw new IllegalArgumentException(
                    "Cả hai người chơi phải sẵn sàng trước khi bắt đầu");
        }

        ChessMatch match =
                matchService.startMatchIfReady(room.getId());

        if (match == null) {
            throw new IllegalStateException(
                    "Không thể khởi tạo trận đấu");
        }

        return MatchResponse.from(match);
    }

    // ========================================================
    // 8. TẠO RESPONSE LOBBY
    // ========================================================

    private RoomLobbyResponse buildLobbyResponse(
            Room room,
            Long requesterId) {

        List<RoomMember> members =
                roomMemberRepository.findByRoom_Id(room.getId());

        /*
         * Bổ sung displayName và avatarUrl để frontend
         * hiển thị tên thật và ảnh đại diện của người chơi.
         */
        List<RoomMemberLobbyResponse> memberResponses =
                members.stream()
                        .map(member -> {

                            User user = member.getUser();

                            return new RoomMemberLobbyResponse(
                                    user.getId(),
                                    user.getUsername(),
                                    user.getDisplayName(),
                                    user.getAvatarUrl(),
                                    member.getPlayerColor(),
                                    member.isReady(),
                                    user.getId().equals(
                                            room.getCreator().getId())
                            );
                        })
                        .toList();

        boolean allReady = members.size() == 2
                && members.stream().allMatch(RoomMember::isReady);

        boolean isHost = room.getCreator().getId()
                .equals(requesterId);

        boolean canStart =
                "WAITING".equalsIgnoreCase(room.getRoomStatus())
                && isHost
                && allReady;

        return new RoomLobbyResponse(
                RoomResponse.from(room, members.size()),
                memberResponses,
                allReady,
                canStart
        );
    }

    // ========================================================
    // 9. RESET TRẠNG THÁI SẴN SÀNG
    // ========================================================

    private void resetReady(Long roomId) {

        List<RoomMember> members =
                roomMemberRepository.findByRoom_Id(roomId);

        for (RoomMember member : members) {
            member.setReady(false);
        }

        roomMemberRepository.saveAll(members);
    }

    // ========================================================
    // 10. BĂM MẬT KHẨU
    // ========================================================

    private String encodeRoomPassword(String rawPassword) {

        if (rawPassword.isBlank()) {
            return null;
        }

        if (rawPassword.length() < 4
                || rawPassword.length() > 64) {

            throw new IllegalArgumentException(
                    "Mật khẩu phòng phải có từ 4 đến 64 ký tự");
        }

        int passwordBytes =
                rawPassword.getBytes(StandardCharsets.UTF_8).length;

        if (passwordBytes > MAX_BCRYPT_BYTES) {
            throw new IllegalArgumentException(
                    "Mật khẩu phòng vượt quá giới hạn hỗ trợ");
        }

        return passwordEncoder.encode(rawPassword);
    }

    // ========================================================
    // 11. KIỂM TRA QUYỀN
    // ========================================================

    private void requireHost(Room room, Long userId) {

        if (userId == null
                || !room.getCreator().getId().equals(userId)) {

            throw new IllegalArgumentException(
                    "Chỉ chủ phòng mới được thực hiện thao tác này");
        }
    }

    private void requireMember(Room room, Long userId) {

        if (userId == null
                || !roomMemberRepository.existsByRoom_IdAndUser_Id(
                        room.getId(), userId)) {

            throw new IllegalArgumentException(
                    "Bạn không phải thành viên của phòng này");
        }
    }

    private void requireWaitingRoom(Room room) {

        if (!"WAITING".equalsIgnoreCase(room.getRoomStatus())) {
            throw new IllegalArgumentException(
                    "Chức năng này chỉ khả dụng khi phòng đang chờ");
        }
    }

    // ========================================================
    // 12. TÌM PHÒNG VÀ THÀNH VIÊN
    // ========================================================

    private Room findRoom(String roomCode) {

        if (roomCode == null || roomCode.isBlank()) {
            throw new IllegalArgumentException(
                    "Mã phòng không được để trống");
        }

        String normalizedCode =
                roomCode.trim().toUpperCase(Locale.ROOT);

        return roomRepository.findByRoomCode(normalizedCode)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Không tìm thấy phòng"));
    }

    private User findOtherMember(
            List<RoomMember> members,
            Long currentUserId) {

        return members.stream()
                .filter(member ->
                        !member.getUser().getId().equals(currentUserId))
                .map(RoomMember::getUser)
                .findFirst()
                .orElse(null);
    }

    // ========================================================
    // 13. TẠO RESPONSE THAO TÁC PHÒNG
    // ========================================================

    private RoomActionResponse buildResponse(
            Room room,
            String message,
            boolean membershipRetained) {

        long currentPlayers =
                roomMemberRepository.countByRoom_Id(room.getId());

        return new RoomActionResponse(
                RoomResponse.from(room, currentPlayers),
                message,
                membershipRetained
        );
    }
}