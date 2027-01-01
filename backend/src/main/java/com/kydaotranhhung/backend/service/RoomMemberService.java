package com.kydaotranhhung.backend.service;

import java.nio.charset.StandardCharsets;
import java.util.Locale;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.kydaotranhhung.backend.entity.Room;
import com.kydaotranhhung.backend.entity.RoomMember;
import com.kydaotranhhung.backend.entity.User;
import com.kydaotranhhung.backend.repository.RoomMemberRepository;
import com.kydaotranhhung.backend.repository.RoomRepository;
import com.kydaotranhhung.backend.repository.UserRepository;

@Service
public class RoomMemberService {

    private final RoomMemberRepository roomMemberRepository;
    private final RoomRepository roomRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final RoomRealtimeService roomRealtimeService;

    private static final int MAX_BCRYPT_BYTES = 72;

        public RoomMemberService(
                RoomMemberRepository roomMemberRepository,
                RoomRepository roomRepository,
                UserRepository userRepository,
                PasswordEncoder passwordEncoder,
                RoomRealtimeService roomRealtimeService) {

        this.roomMemberRepository = roomMemberRepository;
        this.roomRepository = roomRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.roomRealtimeService = roomRealtimeService;
        }

    // Thêm người tạo phòng với quân Đỏ
    @Transactional
    public RoomMember addCreatorAsRed(Room room, User creator) {

        if (room == null || creator == null) {
            throw new IllegalArgumentException(
                    "Thông tin phòng hoặc người tạo không hợp lệ");
        }

        if (roomMemberRepository.existsByRoom_IdAndUser_Id(
                room.getId(), creator.getId())) {

            throw new IllegalArgumentException(
                    "Người tạo đã có trong phòng");
        }

        if (roomMemberRepository.countByRoom_Id(room.getId()) > 0) {
            throw new IllegalArgumentException(
                    "Phòng đã có thành viên");
        }

        RoomMember member = new RoomMember();
        member.setRoom(room);
        member.setUser(creator);
        member.setPlayerColor("RED");
        member.setReady(false);

        return roomMemberRepository.save(member);
    }

    // Tham gia phòng không mật khẩu
    // Giữ lại để tương thích với những nơi đang gọi phương thức cũ.
    @Transactional
    public RoomMember joinRoom(String roomCode, Long userId) {
        return joinRoom(roomCode, userId, null);
    }

    // Tham gia phòng bằng mã và mật khẩu
    @Transactional
    public RoomMember joinRoom(
            String roomCode,
            Long userId,
            String password) {

        return joinRoomInternal(
                roomCode,
                userId,
                password,
                false
        );
    }

    // Tham gia thông qua lời mời hợp lệ
    @Transactional
    public RoomMember joinInvitedRoom(
            String roomCode,
            Long userId) {

        return joinRoomInternal(
                roomCode,
                userId,
                null,
                true
        );
    }

    // Xử lý chung việc tham gia phòng
    private RoomMember joinRoomInternal(
            String roomCode,
            Long userId,
            String password,
            boolean invited) {

        if (roomCode == null || roomCode.isBlank()) {
            throw new IllegalArgumentException(
                    "Mã phòng không được để trống");
        }

        if (userId == null) {
            throw new IllegalArgumentException(
                    "Người chơi không hợp lệ");
        }

        String normalizedCode =
                roomCode.trim().toUpperCase(Locale.ROOT);

        Room room = roomRepository.findByRoomCode(normalizedCode)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Không tìm thấy phòng"));

        User user = userRepository.findById(userId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Không tìm thấy người chơi"));

        if (!"ACTIVE".equalsIgnoreCase(user.getAccountStatus())) {
            throw new IllegalArgumentException(
                    "Tài khoản không hoạt động");
        }

        // Người được mời hợp lệ không cần nhập lại mật khẩu.
        // Những người tham gia bằng mã phòng phải kiểm tra mật khẩu.
        if (!invited) {
            validateRoomPassword(room, password);
        }

        if (!"WAITING".equalsIgnoreCase(room.getRoomStatus())) {
            throw new IllegalArgumentException(
                    "Phòng không còn nhận người chơi");
        }

        if (roomMemberRepository.existsByRoom_IdAndUser_Id(
                room.getId(), user.getId())) {

            throw new IllegalArgumentException(
                    "Bạn đã tham gia phòng này");
        }

        long currentMembers =
                roomMemberRepository.countByRoom_Id(room.getId());

        if (currentMembers >= room.getMaxPlayers()) {
            throw new IllegalArgumentException(
                    "Phòng đã đủ người chơi");
        }

        // Phân màu còn trống
        String playerColor;

        if (!roomMemberRepository.existsByRoom_IdAndPlayerColor(
                room.getId(), "RED")) {

            playerColor = "RED";

        } else {
            playerColor = "BLACK";
        }

        if (roomMemberRepository.existsByRoom_IdAndPlayerColor(
                room.getId(), playerColor)) {

            throw new IllegalArgumentException(
                    "Màu quân này đã có người sử dụng");
        }

        RoomMember member = new RoomMember();
        member.setRoom(room);
        member.setUser(user);
        member.setPlayerColor(playerColor);

        // Thành viên mới luôn bắt đầu ở trạng thái chưa sẵn sàng
        member.setReady(false);

        RoomMember saved = roomMemberRepository.save(member);
        roomRealtimeService.publishLobbyUpdate(room.getRoomCode(), "MEMBER_JOINED");
        return saved;
    }

    // Kiểm tra mật khẩu phòng
    private void validateRoomPassword(
            Room room,
            String rawPassword) {

        String passwordHash = room.getPasswordHash();

        // Phòng không đặt mật khẩu
        if (passwordHash == null || passwordHash.isBlank()) {
            return;
        }

        if (rawPassword == null || rawPassword.isBlank()) {
            throw new IllegalArgumentException(
                    "Phòng này yêu cầu mật khẩu");
        }

        int passwordBytes =
                rawPassword.getBytes(StandardCharsets.UTF_8).length;

        if (passwordBytes > MAX_BCRYPT_BYTES) {
            throw new IllegalArgumentException(
                    "Mật khẩu phòng không hợp lệ");
        }

        if (!passwordEncoder.matches(rawPassword, passwordHash)) {
            throw new IllegalArgumentException(
                    "Mật khẩu phòng không chính xác");
        }
    }

    // Đếm số người chơi trong phòng
    @Transactional(readOnly = true)
    public long countMembers(Long roomId) {
        return roomMemberRepository.countByRoom_Id(roomId);
    }
}