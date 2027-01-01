
package com.kydaotranhhung.backend.service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.kydaotranhhung.backend.dto.RoomInvitationResponse;
import com.kydaotranhhung.backend.entity.Room;
import com.kydaotranhhung.backend.entity.RoomInvitation;
import com.kydaotranhhung.backend.entity.User;
import com.kydaotranhhung.backend.repository.RoomInvitationRepository;
import com.kydaotranhhung.backend.repository.RoomMemberRepository;
import com.kydaotranhhung.backend.repository.RoomRepository;
import com.kydaotranhhung.backend.repository.UserRepository;

@Service
public class RoomInvitationService {

    private final RoomInvitationRepository invitationRepository;
    private final RoomRepository roomRepository;
    private final RoomMemberRepository roomMemberRepository;
    private final UserRepository userRepository;
    private final RoomMemberService roomMemberService;
    private final NotificationService notificationService;

    public RoomInvitationService(
            RoomInvitationRepository invitationRepository,
            RoomRepository roomRepository,
            RoomMemberRepository roomMemberRepository,
            UserRepository userRepository,
            RoomMemberService roomMemberService,
            NotificationService notificationService) {

        this.invitationRepository = invitationRepository;
        this.roomRepository = roomRepository;
        this.roomMemberRepository = roomMemberRepository;
        this.userRepository = userRepository;
        this.roomMemberService = roomMemberService;
        this.notificationService = notificationService;
    }

    // Chủ phòng gửi lời mời cho người chơi khác
    @Transactional
    public RoomInvitationResponse createInvitation(
            String roomCode,
            String inviterUsername,
            String inviteeUsername) {

        if (roomCode == null || roomCode.isBlank()) {
            throw new IllegalArgumentException(
                    "Mã phòng không được để trống");
        }

        if (inviteeUsername == null || inviteeUsername.isBlank()) {
            throw new IllegalArgumentException(
                    "Username người được mời không được để trống");
        }

        String normalizedCode =
                roomCode.trim().toUpperCase(Locale.ROOT);

        Room room = roomRepository.findByRoomCode(normalizedCode)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Không tìm thấy phòng"));

        User inviter = findActiveUser(inviterUsername);
        User invitee = findActiveUser(inviteeUsername.trim());

        if (inviter.getId().equals(invitee.getId())) {
            throw new IllegalArgumentException(
                    "Bạn không thể tự mời chính mình");
        }

        if (!room.getCreator().getId().equals(inviter.getId())) {
            throw new IllegalArgumentException(
                    "Chỉ chủ phòng mới được gửi lời mời");
        }

        if (!"WAITING".equalsIgnoreCase(room.getRoomStatus())) {
            throw new IllegalArgumentException(
                    "Phòng không còn nhận lời mời");
        }

        if (roomMemberRepository.existsByRoom_IdAndUser_Id(
                room.getId(), invitee.getId())) {
            throw new IllegalArgumentException(
                    "Người chơi đã có trong phòng");
        }

        long currentMembers =
                roomMemberRepository.countByRoom_Id(room.getId());

        if (currentMembers >= room.getMaxPlayers()) {
            throw new IllegalArgumentException(
                    "Phòng đã đủ người chơi");
        }

        LocalDateTime now = LocalDateTime.now();

        // Không tạo lời mời trùng khi vẫn còn lời mời đang chờ
        invitationRepository
                .findFirstByRoom_IdAndInvitee_IdAndInvitationStatusOrderByCreatedAtDesc(
                        room.getId(),
                        invitee.getId(),
                        "PENDING"
                )
                .ifPresent(existing -> {
                    if (existing.getExpiresAt() == null
                            || existing.getExpiresAt().isAfter(now)) {
                        throw new IllegalArgumentException(
                                "Người chơi đã có lời mời đang chờ");
                    }

                    existing.setInvitationStatus("EXPIRED");
                    existing.setRespondedAt(now);
                    invitationRepository.save(existing);
                });

        RoomInvitation invitation = new RoomInvitation();
        invitation.setRoom(room);
        invitation.setInviter(inviter);
        invitation.setInvitee(invitee);
        invitation.setInvitationStatus("PENDING");
        invitation.setExpiresAt(now.plusMinutes(15));

        RoomInvitation saved =
                invitationRepository.save(invitation);

        // Tạo thông báo cho người được mời vào phòng.
        // NotificationService sẽ gửi thông báo realtime
        // sau khi transaction lưu lời mời được commit.
                notificationService.notifyRoomInvitationReceived(
                        invitee,
                        inviter,
                        saved
                );

        return RoomInvitationResponse.from(
                saved,
                "Đã gửi lời mời thành công"
        );
    }

    // Xem danh sách lời mời đang chờ của người dùng
    @Transactional
    public List<RoomInvitationResponse> getPendingInvitations(
            String inviteeUsername) {

        User invitee = findActiveUser(inviteeUsername);
        LocalDateTime now = LocalDateTime.now();

        List<RoomInvitation> invitations =
                invitationRepository
                        .findByInvitee_IdAndInvitationStatusOrderByCreatedAtDesc(
                                invitee.getId(),
                                "PENDING"
                        );

        List<RoomInvitationResponse> responses =
                new ArrayList<>();

        for (RoomInvitation invitation : invitations) {

            if (isExpired(invitation, now)) {
                invitation.setInvitationStatus("EXPIRED");
                invitation.setRespondedAt(now);
                invitationRepository.save(invitation);
                continue;
            }

            responses.add(RoomInvitationResponse.from(
                    invitation,
                    "Bạn có lời mời tham gia phòng"
            ));
        }

        return responses;
    }

    // Chấp nhận lời mời
    @Transactional
    public RoomInvitationResponse acceptInvitation(
            Long invitationId,
            String inviteeUsername) {

        User invitee = findActiveUser(inviteeUsername);
        RoomInvitation invitation =
                findInvitationForInvitee(invitationId, invitee.getId());

        checkPending(invitation);

        LocalDateTime now = LocalDateTime.now();

        if (isExpired(invitation, now)) {
            invitation.setInvitationStatus("EXPIRED");
            invitation.setRespondedAt(now);
            invitationRepository.save(invitation);

            return RoomInvitationResponse.from(
                    invitation,
                    "Lời mời đã hết hạn"
            );
        }

        Room room = invitation.getRoom();

        if (!"WAITING".equalsIgnoreCase(room.getRoomStatus())) {
            invitation.setInvitationStatus("CANCELLED");
            invitation.setRespondedAt(now);
            invitationRepository.save(invitation);

            return RoomInvitationResponse.from(
                    invitation,
                    "Phòng không còn nhận người chơi"
            );
        }

        // Người được mời có thể đã tham gia phòng trước đó
        if (!roomMemberRepository.existsByRoom_IdAndUser_Id(
                room.getId(), invitee.getId())) {

            long currentMembers =
                    roomMemberRepository.countByRoom_Id(room.getId());

            if (currentMembers >= room.getMaxPlayers()) {
                invitation.setInvitationStatus("CANCELLED");
                invitation.setRespondedAt(now);
                invitationRepository.save(invitation);

                return RoomInvitationResponse.from(
                        invitation,
                        "Phòng đã đủ người chơi"
                );
            }

            roomMemberService.joinInvitedRoom(
                    room.getRoomCode(),
                    invitee.getId()
            );
        }

        invitation.setInvitationStatus("ACCEPTED");
        invitation.setRespondedAt(now);

        invitationRepository.save(invitation);

        return RoomInvitationResponse.from(
                invitation,
                "Đã chấp nhận lời mời tham gia phòng"
        );
    }

    // Từ chối lời mời
    @Transactional
    public RoomInvitationResponse declineInvitation(
            Long invitationId,
            String inviteeUsername) {

        User invitee = findActiveUser(inviteeUsername);
        RoomInvitation invitation =
                findInvitationForInvitee(invitationId, invitee.getId());

        checkPending(invitation);

        LocalDateTime now = LocalDateTime.now();

        if (isExpired(invitation, now)) {
            invitation.setInvitationStatus("EXPIRED");
            invitation.setRespondedAt(now);
            invitationRepository.save(invitation);

            return RoomInvitationResponse.from(
                    invitation,
                    "Lời mời đã hết hạn"
            );
        }

        invitation.setInvitationStatus("DECLINED");
        invitation.setRespondedAt(now);

        invitationRepository.save(invitation);

        return RoomInvitationResponse.from(
                invitation,
                "Đã từ chối lời mời"
        );
    }

    private User findActiveUser(String username) {

        if (username == null || username.isBlank()) {
            throw new IllegalArgumentException(
                    "Không xác định được người dùng");
        }

        User user = userRepository.findByUsername(username.trim())
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Không tìm thấy người dùng"));

        if (!"ACTIVE".equalsIgnoreCase(user.getAccountStatus())) {
            throw new IllegalArgumentException(
                    "Tài khoản không hoạt động");
        }

        return user;
    }

    private RoomInvitation findInvitationForInvitee(
            Long invitationId,
            Long inviteeId) {

        if (invitationId == null) {
            throw new IllegalArgumentException(
                    "Mã lời mời không hợp lệ");
        }

        return invitationRepository
                .findByIdAndInvitee_Id(invitationId, inviteeId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Không tìm thấy lời mời dành cho bạn"));
    }

    private void checkPending(RoomInvitation invitation) {

        if (!"PENDING".equalsIgnoreCase(
                invitation.getInvitationStatus())) {
            throw new IllegalArgumentException(
                    "Lời mời này không còn ở trạng thái chờ");
        }
    }

    private boolean isExpired(
            RoomInvitation invitation,
            LocalDateTime now) {

        return invitation.getExpiresAt() != null
                && !invitation.getExpiresAt().isAfter(now);
    }
}
