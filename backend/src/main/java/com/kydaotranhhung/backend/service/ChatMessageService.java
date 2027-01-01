package com.kydaotranhhung.backend.service;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.kydaotranhhung.backend.dto.ChatMessageResponse;
import com.kydaotranhhung.backend.entity.ChatMessage;
import com.kydaotranhhung.backend.entity.Room;
import com.kydaotranhhung.backend.entity.User;
import com.kydaotranhhung.backend.repository.ChatMessageRepository;
import com.kydaotranhhung.backend.repository.RoomMemberRepository;
import com.kydaotranhhung.backend.repository.RoomRepository;
import com.kydaotranhhung.backend.repository.UserRepository;

@Service
public class ChatMessageService {

    private static final int MAX_MESSAGE_LENGTH = 2000;
    private final ChatMessageRepository chatMessageRepository;
    private final RoomRepository roomRepository;
    private final RoomMemberRepository roomMemberRepository;
    private final UserRepository userRepository;
    private final RoomRealtimeService roomRealtimeService;

    public ChatMessageService(
            ChatMessageRepository chatMessageRepository,
            RoomRepository roomRepository,
            RoomMemberRepository roomMemberRepository,
            UserRepository userRepository,
            RoomRealtimeService roomRealtimeService) {

        this.chatMessageRepository = chatMessageRepository;
        this.roomRepository = roomRepository;
        this.roomMemberRepository = roomMemberRepository;
        this.userRepository = userRepository;
        this.roomRealtimeService = roomRealtimeService;
    }

    // Lấy 100 tin nhắn gần nhất khi mở chat hoặc lấy tin nhắn mới theo afterId.
    @Transactional(readOnly = true)
    public List<ChatMessageResponse> getMessages(
            String roomCode,
            Long requesterId,
            Long afterId) {

        if (requesterId == null) {
            throw new IllegalArgumentException("Người chơi không hợp lệ");
        }

        if (afterId == null || afterId < 0) {
            throw new IllegalArgumentException("Mốc tin nhắn không hợp lệ");
        }

        Room room = findRoom(roomCode);
        requireRoomMember(room, requesterId);

        List<ChatMessage> messages;

        if (afterId == 0) {
            messages = new ArrayList<>(
                    chatMessageRepository
                            .findTop100ByRoom_IdOrderBySentAtDescIdDesc(room.getId())
            );

            // Truy vấn lấy mới nhất trước; đảo lại để frontend hiển thị từ cũ đến mới.
            Collections.reverse(messages);
        } else {
            messages = chatMessageRepository
                    .findTop100ByRoom_IdAndIdGreaterThanOrderByIdAsc(
                            room.getId(),
                            afterId
                    );
        }

        return messages.stream()
                .map(ChatMessageResponse::from)
                .toList();
    }

    // Gửi tin nhắn vào phòng. Danh tính người gửi luôn lấy từ JWT ở Controller.
    @Transactional
    public ChatMessageResponse sendMessage(
            String roomCode,
            Long senderId,
            String rawMessageText) {

        if (senderId == null) {
            throw new IllegalArgumentException("Người gửi không hợp lệ");
        }

        if (rawMessageText == null || rawMessageText.isBlank()) {
            throw new IllegalArgumentException("Nội dung tin nhắn không được để trống");
        }

        String messageText = rawMessageText.trim();

        if (messageText.length() > MAX_MESSAGE_LENGTH) {
            throw new IllegalArgumentException(
                    "Tin nhắn không được vượt quá "
                    + MAX_MESSAGE_LENGTH + " ký tự"
            );
        }

        Room room = findRoom(roomCode);
        requireRoomMember(room, senderId);

        User sender = userRepository.findById(senderId)
                .orElseThrow(() ->
                        new IllegalArgumentException("Không tìm thấy tài khoản người gửi"));

        if (!"ACTIVE".equalsIgnoreCase(sender.getAccountStatus())) {
            throw new IllegalArgumentException("Tài khoản không hoạt động");
        }

        ChatMessage message = new ChatMessage();
        message.setRoom(room);
        message.setSender(sender);
        message.setMessageText(messageText);
        // Chat gắn theo phòng, không gắn vào một trận cụ thể ở giai đoạn này.
        message.setMatch(null);

        ChatMessage savedMessage = chatMessageRepository.save(message);
        ChatMessageResponse response = ChatMessageResponse.from(savedMessage);
        roomRealtimeService.publishChatMessage(room.getRoomCode(), response);

        return response;
    }

    private Room findRoom(String roomCode) {
        if (roomCode == null || roomCode.isBlank()) {
            throw new IllegalArgumentException("Mã phòng không được để trống");
        }

        String normalizedCode = roomCode.trim().toUpperCase(Locale.ROOT);

        return roomRepository.findByRoomCode(normalizedCode)
                .orElseThrow(() ->
                        new IllegalArgumentException("Không tìm thấy phòng"));
    }

    private void requireRoomMember(Room room, Long userId) {
        boolean isMember = roomMemberRepository.existsByRoom_IdAndUser_Id(
                room.getId(),
                userId
        );

        if (!isMember) {
            throw new IllegalArgumentException(
                    "Bạn không phải thành viên của phòng này"
            );
        }
    }
}
