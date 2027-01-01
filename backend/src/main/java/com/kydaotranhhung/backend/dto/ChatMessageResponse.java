package com.kydaotranhhung.backend.dto;

import java.time.LocalDateTime;

import com.kydaotranhhung.backend.entity.ChatMessage;

public record ChatMessageResponse(
        Long id,
        Long senderUserId,
        String senderUsername,
        String senderDisplayName,
        String senderAvatarUrl,
        String messageText,
        LocalDateTime sentAt
) {
    public static ChatMessageResponse from(ChatMessage message) {
        return new ChatMessageResponse(
                message.getId(),
                message.getSender().getId(),
                message.getSender().getUsername(),
                message.getSender().getDisplayName(),
                message.getSender().getAvatarUrl(),
                message.getMessageText(),
                message.getSentAt()
        );
    }
}
