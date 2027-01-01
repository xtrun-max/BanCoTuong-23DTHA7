
package com.kydaotranhhung.backend.service;

import java.time.LocalDateTime;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import com.kydaotranhhung.backend.dto.NotificationResponse;
import com.kydaotranhhung.backend.entity.Notification;
import com.kydaotranhhung.backend.entity.RoomInvitation;
import com.kydaotranhhung.backend.entity.User;

import com.kydaotranhhung.backend.repository.NotificationRepository;


@Service
@Transactional
public class NotificationService {

    private static final Logger log =
            LoggerFactory.getLogger(NotificationService.class);

    public static final String FRIEND_REQUEST_RECEIVED =
            "FRIEND_REQUEST_RECEIVED";

    public static final String FRIEND_REQUEST_ACCEPTED =
            "FRIEND_REQUEST_ACCEPTED";

    public static final String FRIEND_REQUEST_DECLINED =
            "FRIEND_REQUEST_DECLINED";

    public static final String ROOM_INVITATION_RECEIVED =
            "ROOM_INVITATION_RECEIVED";

    private final NotificationRepository notificationRepository;
    private final UserService userService;
    private final SimpMessagingTemplate messagingTemplate;

    public NotificationService(
            NotificationRepository notificationRepository,
            UserService userService,
            SimpMessagingTemplate messagingTemplate) {

        this.notificationRepository = notificationRepository;
        this.userService = userService;
        this.messagingTemplate = messagingTemplate;
    }

    // ========================================================
    // 1. THÔNG BÁO CÓ LỜI MỜI KẾT BẠN
    // ========================================================

    public void notifyFriendRequestReceived(
            User recipient,
            User sender,
            Long friendshipId) {

        createAndPublish(
                recipient,
                sender,
                FRIEND_REQUEST_RECEIVED,
                "Lời mời kết bạn mới",
                displayName(sender) + " đã gửi lời mời kết bạn cho bạn.",
                "/friends",
                friendshipId,
                null
        );
    }

    // ========================================================
    // 2. THÔNG BÁO LỜI MỜI KẾT BẠN ĐƯỢC CHẤP NHẬN
    // ========================================================

    public void notifyFriendRequestAccepted(
            User recipient,
            User actor,
            Long friendshipId) {

        createAndPublish(
                recipient,
                actor,
                FRIEND_REQUEST_ACCEPTED,
                "Lời mời kết bạn được chấp nhận",
                displayName(actor) + " đã chấp nhận lời mời kết bạn của bạn.",
                "/friends",
                friendshipId,
                null
        );
    }

    // ========================================================
    // 3. THÔNG BÁO LỜI MỜI KẾT BẠN BỊ TỪ CHỐI
    // ========================================================

    public void notifyFriendRequestDeclined(
            User recipient,
            User actor,
            Long friendshipId) {

        createAndPublish(
                recipient,
                actor,
                FRIEND_REQUEST_DECLINED,
                "Lời mời kết bạn đã bị từ chối",
                displayName(actor) + " đã từ chối lời mời kết bạn của bạn.",
                "/friends",
                friendshipId,
                null
        );
    }

    // ========================================================
    // 4. THÔNG BÁO CÓ LỜI MỜI VÀO PHÒNG
    // ========================================================

    public void notifyRoomInvitationReceived(
            User recipient,
            User inviter,
            RoomInvitation invitation) {

        String roomName =
                invitation.getRoom().getRoomName();

        String roomCode =
                invitation.getRoom().getRoomCode();

        createAndPublish(
                recipient,
                inviter,
                ROOM_INVITATION_RECEIVED,
                "Lời mời tham gia phòng",
                displayName(inviter)
                        + " đã mời bạn tham gia phòng "
                        + roomName + ".",
                "/friends",
                invitation.getId(),
                roomCode
        );
    }

    // ========================================================
    // 5. TẠO VÀ GỬI THÔNG BÁO
    // ========================================================

    private void createAndPublish(
            User recipient,
            User actor,
            String type,
            String title,
            String message,
            String targetUrl,
            Long referenceId,
            String referenceCode) {

        Notification notification = new Notification();

        notification.setRecipient(recipient);
        notification.setActor(actor);

        notification.setType(type);
        notification.setTitle(title);
        notification.setMessage(message);

        notification.setTargetUrl(targetUrl);
        notification.setReferenceId(referenceId);
        notification.setReferenceCode(referenceCode);

        Notification saved =
                notificationRepository.save(notification);

        // Tạo DTO ngay trong transaction để tránh truy cập
        // các quan hệ LAZY sau khi transaction kết thúc.
        NotificationResponse response =
                NotificationResponse.from(saved);

        String recipientUsername =
                recipient.getUsername();

        Runnable sendAction = () -> {
            try {
                messagingTemplate.convertAndSendToUser(
                        recipientUsername,
                        "/queue/notifications",
                        response
                );
            } catch (RuntimeException exception) {
                // Không làm ảnh hưởng giao dịch đã commit
                // nếu việc gửi WebSocket gặp lỗi.
                log.warn(
                        "Không thể gửi notification đến user {}: {}",
                        recipientUsername,
                        exception.getMessage()
                );
            }
        };

        // Chỉ gửi sau khi transaction commit thành công.
        if (TransactionSynchronizationManager
                .isSynchronizationActive()) {

            TransactionSynchronizationManager
                    .registerSynchronization(
                            new TransactionSynchronization() {

                @Override
                public void afterCommit() {
                    sendAction.run();
                }
            });

        } else {
            sendAction.run();
        }
    }

    // ========================================================
    // 6. LẤY DANH SÁCH THÔNG BÁO
    // ========================================================

    @Transactional(readOnly = true)
    public List<NotificationResponse> getNotifications(
            String username) {

        User user =
                userService.findByUsername(username);

        return notificationRepository
                .findTop30ByRecipient_IdOrderByCreatedAtDesc(
                        user.getId()
                )
                .stream()
                .map(NotificationResponse::from)
                .toList();
    }

    // ========================================================
    // 7. ĐẾM THÔNG BÁO CHƯA ĐỌC
    // ========================================================

    @Transactional(readOnly = true)
    public long getUnreadCount(String username) {

        User user =
                userService.findByUsername(username);

        return notificationRepository
                .countByRecipient_IdAndReadAtIsNull(
                        user.getId()
                );
    }

    // ========================================================
    // 8. ĐÁNH DẤU MỘT THÔNG BÁO ĐÃ ĐỌC
    // ========================================================

    public NotificationResponse markAsRead(
            Long notificationId,
            String username) {

        User user =
                userService.findByUsername(username);

        Notification notification =
                notificationRepository
                        .findByIdAndRecipient_Id(
                                notificationId,
                                user.getId()
                        )
                        .orElseThrow(() ->
                                new IllegalArgumentException(
                                        "Không tìm thấy thông báo"
                                )
                        );

        if (notification.getReadAt() == null) {
            notification.setReadAt(LocalDateTime.now());
            notificationRepository.save(notification);
        }

        return NotificationResponse.from(notification);
    }

    // ========================================================
    // 9. ĐÁNH DẤU TẤT CẢ ĐÃ ĐỌC
    // ========================================================

    public int markAllAsRead(String username) {

        User user =
                userService.findByUsername(username);

        return notificationRepository.markAllAsRead(
                user.getId(),
                LocalDateTime.now()
        );
    }

    private String displayName(User user) {

        if (user.getDisplayName() == null
                || user.getDisplayName().isBlank()) {

            return user.getUsername();
        }

        return user.getDisplayName();
    }
}
