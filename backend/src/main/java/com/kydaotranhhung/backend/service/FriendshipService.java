
package com.kydaotranhhung.backend.service;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.kydaotranhhung.backend.dto.FriendshipResponse;
import com.kydaotranhhung.backend.dto.UserSearchResponse;

import com.kydaotranhhung.backend.entity.Friendship;
import com.kydaotranhhung.backend.entity.User;

import com.kydaotranhhung.backend.repository.FriendshipRepository;
import com.kydaotranhhung.backend.repository.UserRepository;

@Service
@Transactional
public class FriendshipService {

    private static final int SEARCH_LIMIT = 20;

    private final FriendshipRepository friendshipRepository;
    private final UserRepository userRepository;
    private final UserService userService;
    private final NotificationService notificationService;

    public FriendshipService(
            FriendshipRepository friendshipRepository,
            UserRepository userRepository,
            UserService userService,
            NotificationService notificationService) {

        this.friendshipRepository = friendshipRepository;
        this.userRepository = userRepository;
        this.userService = userService;
        this.notificationService = notificationService;
    }

    // ========================================================
    // 1. TÌM KIẾM NGƯỜI CHƠI
    // ========================================================

    @Transactional(readOnly = true)
    public List<UserSearchResponse> searchUsers(
            String currentUsername,
            String keyword) {

        User currentUser =
                userService.findByUsername(currentUsername);

        if (keyword == null || keyword.trim().length() < 2) {
            throw new IllegalArgumentException(
                    "Vui lòng nhập ít nhất 2 ký tự để tìm kiếm");
        }

        String normalizedKeyword = keyword.trim();

        if (normalizedKeyword.length() > 50) {
            normalizedKeyword =
                    normalizedKeyword.substring(0, 50);
        }

        return userRepository.searchActiveUsers(
                        currentUser.getId(),
                        normalizedKeyword,
                        PageRequest.of(0, SEARCH_LIMIT)
                )
                .stream()
                .map(UserSearchResponse::from)
                .toList();
    }

    // ========================================================
    // 2. GỬI LỜI MỜI KẾT BẠN
    // ========================================================

    public FriendshipResponse sendRequest(
            String currentUsername,
            String targetUsername) {

        User currentUser =
                userService.findByUsername(currentUsername);

        if (targetUsername == null || targetUsername.isBlank()) {
            throw new IllegalArgumentException(
                    "Username người nhận không hợp lệ");
        }

        User targetUser =
                userService.findByUsername(targetUsername.trim());

        if (currentUser.getId().equals(targetUser.getId())) {
            throw new IllegalArgumentException(
                    "Bạn không thể gửi lời mời kết bạn cho chính mình");
        }

        Long lowId = Math.min(
                currentUser.getId(),
                targetUser.getId()
        );

        Long highId = Math.max(
                currentUser.getId(),
                targetUser.getId()
        );

        Friendship friendship = friendshipRepository
                .findByUserLow_IdAndUserHigh_Id(lowId, highId)
                .orElse(null);

        // Kiểm tra quan hệ đã tồn tại giữa hai người.
        if (friendship != null) {

            String status = friendship.getStatus();

            if (Friendship.ACCEPTED.equalsIgnoreCase(status)) {
                throw new IllegalArgumentException(
                        "Hai người đã là bạn bè");
            }

            if (Friendship.PENDING.equalsIgnoreCase(status)) {

                if (friendship.getRequestedBy().getId()
                        .equals(currentUser.getId())) {

                    throw new IllegalArgumentException(
                            "Bạn đã gửi lời mời kết bạn cho người này");
                }

                throw new IllegalArgumentException(
                        "Người này đã gửi lời mời kết bạn cho bạn. "
                        + "Hãy kiểm tra lời mời đang chờ.");
            }

            // Quan hệ cũ đã bị từ chối, hủy hoặc xóa.
            // Cho phép gửi lại lời mời.
            friendship.setRequestedBy(currentUser);
            friendship.setStatus(Friendship.PENDING);
            friendship.setCreatedAt(LocalDateTime.now());

        } else {

            friendship = new Friendship();

            friendship.setUserLow(
                    currentUser.getId() < targetUser.getId()
                            ? currentUser
                            : targetUser
            );

            friendship.setUserHigh(
                    currentUser.getId() < targetUser.getId()
                            ? targetUser
                            : currentUser
            );

            friendship.setRequestedBy(currentUser);
            friendship.setStatus(Friendship.PENDING);
        }

        Friendship saved =
                friendshipRepository.save(friendship);

        // Thông báo cho người được gửi lời mời.
        notificationService.notifyFriendRequestReceived(
                targetUser,
                currentUser,
                saved.getId()
        );

        return FriendshipResponse.from(
                saved,
                currentUser,
                "OUTGOING"
        );
    }

    // ========================================================
    // 3. LẤY DANH SÁCH BẠN BÈ
    // ========================================================

    @Transactional(readOnly = true)
    public List<FriendshipResponse> getFriends(
            String currentUsername) {

        User currentUser =
                userService.findByUsername(currentUsername);

        return friendshipRepository
                .findAcceptedByUserId(currentUser.getId())
                .stream()
                .map(friendship ->
                        FriendshipResponse.from(
                                friendship,
                                currentUser,
                                "FRIEND"
                        )
                )
                .toList();
    }

    // ========================================================
    // 4. LẤY LỜI MỜI KẾT BẠN ĐANG CHỜ
    // ========================================================

    @Transactional(readOnly = true)
    public List<FriendshipResponse> getIncomingRequests(
            String currentUsername) {

        User currentUser =
                userService.findByUsername(currentUsername);

        return friendshipRepository
                .findIncomingRequests(currentUser.getId())
                .stream()
                .map(friendship ->
                        FriendshipResponse.from(
                                friendship,
                                currentUser,
                                "INCOMING"
                        )
                )
                .toList();
    }

    // ========================================================
    // 5. LẤY LỜI MỜI KẾT BẠN ĐÃ GỬI
    // ========================================================

    @Transactional(readOnly = true)
    public List<FriendshipResponse> getOutgoingRequests(
            String currentUsername) {

        User currentUser =
                userService.findByUsername(currentUsername);

        return friendshipRepository
                .findOutgoingRequests(currentUser.getId())
                .stream()
                .map(friendship ->
                        FriendshipResponse.from(
                                friendship,
                                currentUser,
                                "OUTGOING"
                        )
                )
                .toList();
    }

    // ========================================================
    // 6. CHẤP NHẬN LỜI MỜI KẾT BẠN
    // ========================================================

    public FriendshipResponse acceptRequest(
            Long requestId,
            String currentUsername) {

        User currentUser =
                userService.findByUsername(currentUsername);

        Friendship friendship =
                findRequestForUpdate(requestId, currentUser);

        if (!Friendship.PENDING.equalsIgnoreCase(
                friendship.getStatus())) {

            throw new IllegalArgumentException(
                    "Lời mời này không còn ở trạng thái chờ");
        }

        if (friendship.getRequestedBy().getId()
                .equals(currentUser.getId())) {

            throw new IllegalArgumentException(
                    "Bạn không thể chấp nhận lời mời do chính mình gửi");
        }

        friendship.setStatus(Friendship.ACCEPTED);

        Friendship saved =
                friendshipRepository.save(friendship);

        // Thông báo cho người đã gửi lời mời ban đầu.
        notificationService.notifyFriendRequestAccepted(
                friendship.getRequestedBy(),
                currentUser,
                saved.getId()
        );

        return FriendshipResponse.from(
                saved,
                currentUser,
                "FRIEND"
        );
    }

    // ========================================================
    // 7. TỪ CHỐI LỜI MỜI KẾT BẠN
    // ========================================================

    public FriendshipResponse declineRequest(
            Long requestId,
            String currentUsername) {

        User currentUser =
                userService.findByUsername(currentUsername);

        Friendship friendship =
                findRequestForUpdate(requestId, currentUser);

        if (!Friendship.PENDING.equalsIgnoreCase(
                friendship.getStatus())) {

            throw new IllegalArgumentException(
                    "Lời mời này không còn ở trạng thái chờ");
        }

        if (friendship.getRequestedBy().getId()
                .equals(currentUser.getId())) {

            throw new IllegalArgumentException(
                    "Bạn không thể từ chối lời mời do chính mình gửi");
        }

        friendship.setStatus(Friendship.DECLINED);

        Friendship saved =
                friendshipRepository.save(friendship);

        // Thông báo cho người đã gửi lời mời ban đầu.
        notificationService.notifyFriendRequestDeclined(
                friendship.getRequestedBy(),
                currentUser,
                saved.getId()
        );

        return FriendshipResponse.from(
                saved,
                currentUser,
                "INCOMING"
        );
    }

    // ========================================================
    // 8. HỦY LỜI MỜI ĐÃ GỬI
    // ========================================================

    public FriendshipResponse cancelRequest(
            Long requestId,
            String currentUsername) {

        User currentUser =
                userService.findByUsername(currentUsername);

        Friendship friendship =
                findRequestForUpdate(requestId, currentUser);

        if (!Friendship.PENDING.equalsIgnoreCase(
                friendship.getStatus())) {

            throw new IllegalArgumentException(
                    "Lời mời này không còn ở trạng thái chờ");
        }

        if (!friendship.getRequestedBy().getId()
                .equals(currentUser.getId())) {

            throw new IllegalArgumentException(
                    "Bạn không có quyền hủy lời mời này");
        }

        friendship.setStatus(Friendship.CANCELLED);

        Friendship saved =
                friendshipRepository.save(friendship);

        return FriendshipResponse.from(
                saved,
                currentUser,
                "OUTGOING"
        );
    }

    // ========================================================
    // 9. HỦY KẾT BẠN
    // ========================================================

    public void removeFriend(
            Long friendUserId,
            String currentUsername) {

        User currentUser =
                userService.findByUsername(currentUsername);

        if (friendUserId == null
                || friendUserId.equals(currentUser.getId())) {

            throw new IllegalArgumentException(
                    "Người dùng cần hủy kết bạn không hợp lệ");
        }

        Long lowId = Math.min(
                currentUser.getId(),
                friendUserId
        );

        Long highId = Math.max(
                currentUser.getId(),
                friendUserId
        );

        Friendship friendship = friendshipRepository
                .findByUserLow_IdAndUserHigh_Id(lowId, highId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Không tìm thấy quan hệ bạn bè"));

        if (!Friendship.ACCEPTED.equalsIgnoreCase(
                friendship.getStatus())) {

            throw new IllegalArgumentException(
                    "Hai người hiện không phải bạn bè");
        }

        friendship.setStatus(Friendship.REMOVED);

        friendshipRepository.save(friendship);
    }

    // ========================================================
    // 10. KIỂM TRA VÀ LẤY LỜI MỜI CÓ KHÓA BẢN GHI
    // ========================================================

    private Friendship findRequestForUpdate(
            Long requestId,
            User currentUser) {

        if (requestId == null) {
            throw new IllegalArgumentException(
                    "Mã lời mời không hợp lệ");
        }

        Friendship friendship = friendshipRepository
                .findByIdForUpdate(requestId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Không tìm thấy lời mời kết bạn"));

        boolean isParticipant =
                friendship.getUserLow().getId()
                        .equals(currentUser.getId())
                || friendship.getUserHigh().getId()
                        .equals(currentUser.getId());

        if (!isParticipant) {
            throw new IllegalArgumentException(
                    "Bạn không có quyền thao tác lời mời này");
        }

        return friendship;
    }
}
