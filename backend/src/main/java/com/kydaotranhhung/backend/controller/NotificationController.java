
package com.kydaotranhhung.backend.controller;

import java.security.Principal;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import org.springframework.web.server.ResponseStatusException;

import com.kydaotranhhung.backend.dto.NotificationResponse;
import com.kydaotranhhung.backend.dto.NotificationUnreadCountResponse;
import com.kydaotranhhung.backend.service.NotificationService;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(
            NotificationService notificationService) {

        this.notificationService = notificationService;
    }

    // Lấy 30 thông báo gần nhất
    @GetMapping
    public List<NotificationResponse> getNotifications(
            Principal principal) {

        return notificationService.getNotifications(
                getUsername(principal)
        );
    }

    // Đếm số thông báo chưa đọc
    @GetMapping("/unread-count")
    public NotificationUnreadCountResponse getUnreadCount(
            Principal principal) {

        long count =
                notificationService.getUnreadCount(
                        getUsername(principal)
                );

        return new NotificationUnreadCountResponse(count);
    }

    // Đánh dấu một thông báo đã đọc
    @PatchMapping("/{notificationId}/read")
    public NotificationResponse markAsRead(
            @PathVariable Long notificationId,
            Principal principal) {

        return notificationService.markAsRead(
                notificationId,
                getUsername(principal)
        );
    }

    // Đánh dấu tất cả thông báo đã đọc
    @PatchMapping("/read-all")
    public MarkAllReadResponse markAllAsRead(
            Principal principal) {

        int updatedCount =
                notificationService.markAllAsRead(
                        getUsername(principal)
                );

        return new MarkAllReadResponse(updatedCount);
    }

    private String getUsername(Principal principal) {

        if (principal == null
                || principal.getName() == null
                || principal.getName().isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Bạn chưa đăng nhập"
            );
        }

        return principal.getName();
    }

    public record MarkAllReadResponse(
            int updatedCount
    ) {
    }
}
