
package com.kydaotranhhung.backend.dto;

import java.time.LocalDateTime;

import com.kydaotranhhung.backend.entity.Notification;
import com.kydaotranhhung.backend.entity.User;

public record NotificationResponse(
        Long id,
        String type,
        String title,
        String message,
        String targetUrl,
        Long referenceId,
        String referenceCode,
        boolean read,
        LocalDateTime createdAt,
        LocalDateTime readAt,
        Long actorUserId,
        String actorUsername,
        String actorDisplayName,
        String actorAvatarUrl
) {

    public static NotificationResponse from(
            Notification notification) {

        User actor = notification.getActor();

        String actorDisplayName = null;
        String actorUsername = null;
        String actorAvatarUrl = null;
        Long actorUserId = null;

        if (actor != null) {
            actorUserId = actor.getId();
            actorUsername = actor.getUsername();

            actorDisplayName =
                    actor.getDisplayName() == null
                    || actor.getDisplayName().isBlank()
                            ? actor.getUsername()
                            : actor.getDisplayName();

            actorAvatarUrl = actor.getAvatarUrl();
        }

        return new NotificationResponse(
                notification.getId(),
                notification.getType(),
                notification.getTitle(),
                notification.getMessage(),
                notification.getTargetUrl(),
                notification.getReferenceId(),
                notification.getReferenceCode(),
                notification.getReadAt() != null,
                notification.getCreatedAt(),
                notification.getReadAt(),
                actorUserId,
                actorUsername,
                actorDisplayName,
                actorAvatarUrl
        );
    }
}
