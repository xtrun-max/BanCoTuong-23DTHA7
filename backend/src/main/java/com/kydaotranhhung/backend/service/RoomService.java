package com.kydaotranhhung.backend.service;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.List;
import java.util.Locale;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.kydaotranhhung.backend.dto.CreateRoomRequest;
import com.kydaotranhhung.backend.entity.Room;
import com.kydaotranhhung.backend.entity.User;
import com.kydaotranhhung.backend.repository.RoomRepository;
import com.kydaotranhhung.backend.repository.UserRepository;

@Service
public class RoomService {

    private final RoomMemberService roomMemberService;
    private final RoomRepository roomRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    private static final SecureRandom RANDOM = new SecureRandom();

    private static final String ROOM_CODE_CHARACTERS =
            "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private static final int ROOM_CODE_LENGTH = 8;
    private static final int MAX_GENERATE_ATTEMPTS = 10;
    private static final int MAX_BCRYPT_BYTES = 72;

    public RoomService(
            RoomMemberService roomMemberService,
            RoomRepository roomRepository,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder) {

        this.roomMemberService = roomMemberService;
        this.roomRepository = roomRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    // Tạo phòng mới
    @Transactional
    public Room createRoom(Long creatorId, CreateRoomRequest request) {

        if (creatorId == null) {
            throw new IllegalArgumentException(
                    "Người tạo phòng không hợp lệ");
        }

        if (request == null || request.roomName() == null) {
            throw new IllegalArgumentException(
                    "Thông tin phòng không hợp lệ");
        }

        User creator = userRepository.findById(creatorId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Không tìm thấy người tạo phòng"));

        if (!"ACTIVE".equalsIgnoreCase(creator.getAccountStatus())) {
            throw new IllegalArgumentException(
                    "Tài khoản không hoạt động");
        }

        String roomName = request.roomName().trim();

        if (roomName.isEmpty() || roomName.length() > 100) {
            throw new IllegalArgumentException(
                    "Tên phòng không hợp lệ");
        }

        String visibility = request.visibility() == null
                ? "PUBLIC"
                : request.visibility().trim().toUpperCase(Locale.ROOT);

        if (!visibility.equals("PUBLIC")
                && !visibility.equals("PRIVATE")) {

            throw new IllegalArgumentException(
                    "Chế độ phòng không hợp lệ");
        }

        Integer timeLimit = request.timeLimitSeconds() == null
                ? 600
                : request.timeLimitSeconds();

        Integer increment = request.incrementSeconds() == null
                ? 0
                : request.incrementSeconds();

        if (timeLimit <= 0 || increment < 0) {
            throw new IllegalArgumentException(
                    "Thiết lập thời gian không hợp lệ");
        }

        // Kiểm tra và băm mật khẩu phòng
        String passwordHash = null;
        String rawPassword = request.password();

        if (rawPassword != null && !rawPassword.isBlank()) {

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

            passwordHash = passwordEncoder.encode(rawPassword);
        }

        Room room = new Room();

        room.setRoomCode(generateRoomCode());
        room.setRoomName(roomName);
        room.setCreator(creator);
        room.setVisibility(visibility);
        room.setPasswordHash(passwordHash);
        room.setRoomStatus("WAITING");
        room.setMaxPlayers((byte) 2);
        room.setTimeLimitSeconds(timeLimit);
        room.setIncrementSeconds(increment);

        Room savedRoom = roomRepository.save(room);

        roomMemberService.addCreatorAsRed(savedRoom, creator);

        return savedRoom;
    }

    // Sinh mã phòng duy nhất
    private String generateRoomCode() {

        for (int attempt = 0;
                attempt < MAX_GENERATE_ATTEMPTS;
                attempt++) {

            StringBuilder code =
                    new StringBuilder(ROOM_CODE_LENGTH);

            for (int i = 0; i < ROOM_CODE_LENGTH; i++) {

                int index = RANDOM.nextInt(
                        ROOM_CODE_CHARACTERS.length());

                code.append(
                        ROOM_CODE_CHARACTERS.charAt(index));
            }

            String roomCode = code.toString();

            if (!roomRepository.existsByRoomCode(roomCode)) {
                return roomCode;
            }
        }

        throw new IllegalStateException(
                "Không thể tạo mã phòng, vui lòng thử lại");
    }

    // Lấy danh sách phòng công khai đang chờ
    @Transactional(readOnly = true)
    public List<Room> getPublicWaitingRooms() {

        return roomRepository
                .findByVisibilityAndRoomStatusOrderByCreatedAtDesc(
                        "PUBLIC",
                        "WAITING");
    }

    // Lấy danh sách phòng công khai đang thi đấu (để xem trực tiếp)
    @Transactional(readOnly = true)
    public List<Room> getPublicPlayingRooms() {

        return roomRepository
                .findByVisibilityAndRoomStatusOrderByCreatedAtDesc(
                        "PUBLIC",
                        "PLAYING");
    }

    // Tìm phòng bằng mã phòng
    @Transactional(readOnly = true)
    public Room getRoomByCode(String roomCode) {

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

    // Lấy danh sách phòng do một người chơi tạo
    @Transactional(readOnly = true)
    public List<Room> getRoomsByCreator(Long creatorId) {

        if (creatorId == null) {
            throw new IllegalArgumentException(
                    "Người chơi không hợp lệ");
        }

        return roomRepository
                .findByCreator_IdOrderByCreatedAtDesc(creatorId);
    }

    // Lấy phòng công khai theo mã
    @Transactional(readOnly = true)
    public Room getPublicRoomByCode(String roomCode) {

        Room room = getRoomByCode(roomCode);

        if (!"PUBLIC".equalsIgnoreCase(room.getVisibility())) {
            throw new IllegalArgumentException(
                    "Không tìm thấy phòng công khai");
        }

        return room;
    }
}