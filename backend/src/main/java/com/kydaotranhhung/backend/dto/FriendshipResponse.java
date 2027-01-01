package com.kydaotranhhung.backend.dto;

import java.time.LocalDateTime;

import com.kydaotranhhung.backend.entity.Friendship;
import com.kydaotranhhung.backend.entity.User;

public record FriendshipResponse(
        Long friendshipId,
        Long userId,
        String username,
        String displayName,
        String avatarUrl,
        String status,
        String direction,
        LocalDateTime createdAt
) {

    public static FriendshipResponse from(
            Friendship friendship,
            User currentUser,
            String direction) {

        User otherUser;

        if (friendship.getUserLow().getId()
                .equals(currentUser.getId())) {

            otherUser = friendship.getUserHigh();

        } else {

            otherUser = friendship.getUserLow();
        }

        return new FriendshipResponse(
                friendship.getId(),
                otherUser.getId(),
                otherUser.getUsername(),
                otherUser.getDisplayName(),
                otherUser.getAvatarUrl(),
                friendship.getStatus(),
                direction,
                friendship.getCreatedAt()
        );
    }
}