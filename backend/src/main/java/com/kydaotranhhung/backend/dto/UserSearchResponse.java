package com.kydaotranhhung.backend.dto;

import com.kydaotranhhung.backend.entity.User;

public record UserSearchResponse(
        Long userId,
        String username,
        String displayName,
        String avatarUrl
) {

    public static UserSearchResponse from(User user) {

        return new UserSearchResponse(
                user.getId(),
                user.getUsername(),
                user.getDisplayName(),
                user.getAvatarUrl()
        );
    }
}