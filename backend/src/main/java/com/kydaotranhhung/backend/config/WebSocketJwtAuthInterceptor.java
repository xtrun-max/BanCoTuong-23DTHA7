
package com.kydaotranhhung.backend.config;

import java.security.Principal;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

import org.springframework.stereotype.Component;

import com.kydaotranhhung.backend.entity.Room;
import com.kydaotranhhung.backend.entity.User;

import com.kydaotranhhung.backend.repository.RoomMemberRepository;
import com.kydaotranhhung.backend.repository.RoomRepository;
import com.kydaotranhhung.backend.repository.UserRepository;

@Component
public class WebSocketJwtAuthInterceptor
        implements ChannelInterceptor {

    private static final Pattern ROOM_MEMBER_SUBSCRIBE_PATTERN =
        Pattern.compile(
            "^/topic/rooms/([A-Za-z0-9_-]{1,20})/(webrtc|lobby|chat)$"
        );

    private static final Pattern ROOM_MATCH_SUBSCRIBE_PATTERN =
        Pattern.compile(
            "^/topic/rooms/([A-Za-z0-9_-]{1,20})/match$"
        );

    private static final Pattern SEND_PATTERN =
        Pattern.compile(
            "^/app/rooms/([A-Za-z0-9_-]{1,20})/webrtc$"
        );

    // Kênh thông báo riêng tư và ghép trận nhanh
    private static final Pattern USER_QUEUE_SUBSCRIBE_PATTERN =
        Pattern.compile(
            "^/user/queue/(notifications|matchmaking)$"
        );

    private final JwtDecoder jwtDecoder;
    private final RoomRepository roomRepository;
    private final RoomMemberRepository roomMemberRepository;
    private final UserRepository userRepository;

    public WebSocketJwtAuthInterceptor(
            JwtDecoder jwtDecoder,
            RoomRepository roomRepository,
            RoomMemberRepository roomMemberRepository,
            UserRepository userRepository) {

        this.jwtDecoder = jwtDecoder;
        this.roomRepository = roomRepository;
        this.roomMemberRepository = roomMemberRepository;
        this.userRepository = userRepository;
    }

    @Override
    public Message<?> preSend(
            Message<?> message,
            MessageChannel channel) {

        StompHeaderAccessor accessor =
            MessageHeaderAccessor.getAccessor(
                message,
                StompHeaderAccessor.class
            );

        if (accessor == null || accessor.getCommand() == null) {
            return message;
        }

        StompCommand command = accessor.getCommand();

        switch (command) {

            case CONNECT -> authenticate(accessor);

            case SUBSCRIBE -> authorizeSubscription(accessor);

            case SEND -> authorizeRoom(
                accessor,
                SEND_PATTERN
            );

            default -> {
                // Không cần xử lý các frame khác.
            }
        }

        return message;
    }

    // ========================================================
    // 1. XÁC THỰC JWT KHI CLIENT CONNECT
    // ========================================================

    private void authenticate(StompHeaderAccessor accessor) {

        String authorization =
            accessor.getFirstNativeHeader("Authorization");

        if (authorization == null) {
            authorization =
                accessor.getFirstNativeHeader("authorization");
        }

        if (authorization == null ||
                !authorization.startsWith("Bearer ")) {

            throw new AccessDeniedException(
                "WebSocket yêu cầu Bearer Token"
            );
        }

        String token = authorization.substring(7).trim();

        if (token.isBlank()) {
            throw new AccessDeniedException(
                "Access Token không hợp lệ"
            );
        }

        try {
            Jwt jwt = jwtDecoder.decode(token);

            if (jwt.getSubject() == null ||
                    jwt.getSubject().isBlank()) {

                throw new AccessDeniedException(
                    "JWT không có username"
                );
            }

            Object rawUserId =
                jwt.getClaims().get("userId");

            if (!(rawUserId instanceof Number)) {
                throw new AccessDeniedException(
                    "JWT không có userId hợp lệ"
                );
            }

            JwtAuthenticationToken authentication =
                new JwtAuthenticationToken(
                    jwt,
                    List.of(),
                    jwt.getSubject()
                );

            accessor.setUser(authentication);

        } catch (JwtException | IllegalArgumentException exception) {

            throw new AccessDeniedException(
                "Access Token không hợp lệ, hết hạn hoặc tài khoản không hoạt động",
                exception
            );
        }
    }

    // ========================================================
    // 2. KIỂM TRA QUYỀN SUBSCRIBE
    // ========================================================

    private void authorizeSubscription(
            StompHeaderAccessor accessor) {

        String destination = accessor.getDestination();

        if (destination == null) {
            throw new AccessDeniedException(
                "Destination không hợp lệ"
            );
        }

        // Kênh thông báo riêng tư và ghép trận nhanh
        if (USER_QUEUE_SUBSCRIBE_PATTERN
                .matcher(destination)
                .matches()) {

            // Chỉ tài khoản có JWT hợp lệ và còn ACTIVE
            getAuthenticatedUserId(accessor.getUser());
            return;
        }

        // Kênh trận đấu: cho phép thành viên phòng HOẶC người xem phòng công khai/không mật khẩu
        Matcher matchMatcher = ROOM_MATCH_SUBSCRIBE_PATTERN.matcher(destination);
        if (matchMatcher.matches()) {
            authorizeMatchSubscription(accessor, matchMatcher.group(1));
            return;
        }

        // Các kênh WebRTC / Lobby / Chat yêu cầu là thành viên phòng
        authorizeRoom(
            accessor,
            ROOM_MEMBER_SUBSCRIBE_PATTERN
        );
    }

    private void authorizeMatchSubscription(
            StompHeaderAccessor accessor,
            String roomCode) {

        Long userId = getAuthenticatedUserId(accessor.getUser());

        Room room = roomRepository.findByRoomCode(roomCode.toUpperCase())
            .orElseThrow(() ->
                new AccessDeniedException("Phòng không tồn tại")
            );

        boolean isMember = roomMemberRepository.existsByRoom_IdAndUser_Id(
            room.getId(),
            userId
        );

        if (isMember) {
            return;
        }

        boolean isPublicOrNoPassword =
            "PUBLIC".equalsIgnoreCase(room.getVisibility())
            || room.getPasswordHash() == null
            || room.getPasswordHash().isBlank();

        if (!isPublicOrNoPassword) {
            throw new AccessDeniedException(
                "Phòng riêng tư có mật khẩu không cho phép xem trực tiếp"
            );
        }
    }

    // ========================================================
    // 3. KIỂM TRA QUYỀN TRUY CẬP PHÒNG
    // ========================================================

    private void authorizeRoom(
            StompHeaderAccessor accessor,
            Pattern destinationPattern) {

        String destination = accessor.getDestination();

        if (destination == null) {
            throw new AccessDeniedException(
                "Destination không hợp lệ"
            );
        }

        Matcher matcher =
            destinationPattern.matcher(destination);

        if (!matcher.matches()) {
            throw new AccessDeniedException(
                "Không được phép truy cập destination này"
            );
        }

        String roomCode = matcher.group(1);

        Long userId = getAuthenticatedUserId(
            accessor.getUser()
        );

        Room room = roomRepository.findByRoomCode(roomCode)
            .orElseThrow(() ->
                new AccessDeniedException(
                    "Phòng không tồn tại"
                )
            );

        boolean isMember =
            roomMemberRepository.existsByRoom_IdAndUser_Id(
                room.getId(),
                userId
            );

        if (!isMember) {
            throw new AccessDeniedException(
                "Bạn không phải thành viên của phòng này"
            );
        }
    }

    // ========================================================
    // 4. LẤY USER ID TỪ JWT VÀ KIỂM TRA DATABASE
    // ========================================================

    private Long getAuthenticatedUserId(Principal principal) {

        if (!(principal instanceof JwtAuthenticationToken authentication)) {
            throw new AccessDeniedException(
                "WebSocket chưa được xác thực"
            );
        }

        Object rawUserId =
            authentication.getToken()
                .getClaims()
                .get("userId");

        if (!(rawUserId instanceof Number number)) {
            throw new AccessDeniedException(
                "userId trong JWT không hợp lệ"
            );
        }

        long userId = number.longValue();

        if (userId <= 0) {
            throw new AccessDeniedException(
                "userId trong JWT không hợp lệ"
            );
        }

        User user = userRepository.findById(userId)
            .orElseThrow(() ->
                new AccessDeniedException(
                    "Tài khoản không tồn tại"
                )
            );

        if (!"ACTIVE".equalsIgnoreCase(
                user.getAccountStatus())) {

            throw new AccessDeniedException(
                "Tài khoản hiện không hoạt động"
            );
        }

        if (!user.getUsername().equals(
                authentication.getToken().getSubject())) {

            throw new AccessDeniedException(
                "Thông tin người dùng không hợp lệ"
            );
        }

        return userId;
    }
}
