
package com.kydaotranhhung.backend.controller;

import java.security.Principal;
import java.time.Instant;

import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

import org.springframework.stereotype.Controller;

import jakarta.validation.Valid;

import com.kydaotranhhung.backend.dto.WebRtcSignalRequest;
import com.kydaotranhhung.backend.dto.WebRtcSignalResponse;

import com.kydaotranhhung.backend.entity.Room;

import com.kydaotranhhung.backend.repository.RoomMemberRepository;
import com.kydaotranhhung.backend.repository.RoomRepository;

@Controller
public class WebRtcSignalingController {

    private final SimpMessagingTemplate messagingTemplate;

    private final RoomRepository roomRepository;

    private final RoomMemberRepository roomMemberRepository;

    public WebRtcSignalingController(
            SimpMessagingTemplate messagingTemplate,
            RoomRepository roomRepository,
            RoomMemberRepository roomMemberRepository) {

        this.messagingTemplate = messagingTemplate;
        this.roomRepository = roomRepository;
        this.roomMemberRepository = roomMemberRepository;
    }

    // Nhận tín hiệu WebRTC từ người chơi và chuyển tiếp đến phòng
    @MessageMapping("/rooms/{roomCode}/webrtc")
    public void handleWebRtcSignal(
            @DestinationVariable("roomCode") String roomCode,
            @Valid @Payload WebRtcSignalRequest request,
            Principal principal) {

        // 1. Lấy thông tin JWT đã được xác thực
        if (!(principal instanceof JwtAuthenticationToken authentication)) {
            throw new AccessDeniedException(
                "Người chơi chưa được xác thực"
            );
        }

        // 2. Lấy userId từ JWT
        Long senderUserId = extractUserId(authentication);

        // 3. Kiểm tra phòng tồn tại
        Room room = roomRepository.findByRoomCode(roomCode)
            .orElseThrow(() ->
                new AccessDeniedException(
                    "Phòng không tồn tại"
                )
            );

        // 4. Kiểm tra người gửi có thuộc phòng không
        boolean isMember =
            roomMemberRepository.existsByRoom_IdAndUser_Id(
                room.getId(),
                senderUserId
            );

        if (!isMember) {
            throw new AccessDeniedException(
                "Bạn không phải thành viên của phòng này"
            );
        }

        // 5. Kiểm tra payload phải là JSON Object
        if (request.payload() == null ||
                !request.payload().isObject()) {

            throw new IllegalArgumentException(
                "Payload WebRTC phải là một JSON Object"
            );
        }

        // 6. Tạo thông tin tín hiệu trả về
        WebRtcSignalResponse response =
            new WebRtcSignalResponse(
                roomCode,
                request.type(),
                senderUserId,
                authentication.getToken().getSubject(),
                authentication.getToken()
                    .getClaimAsString("displayName"),
                request.payload(),
                Instant.now()
            );

        // 7. Phát tín hiệu đến các thành viên trong phòng
        String destination =
            "/topic/rooms/" + roomCode + "/webrtc";

        messagingTemplate.convertAndSend(
            destination,
            response
        );
    }

    // Lấy userId từ JWT
    private Long extractUserId(
            JwtAuthenticationToken authentication) {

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

        return userId;
    }
}
