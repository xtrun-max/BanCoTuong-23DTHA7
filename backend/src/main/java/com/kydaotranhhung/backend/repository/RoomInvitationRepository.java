
package com.kydaotranhhung.backend.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.kydaotranhhung.backend.entity.RoomInvitation;

public interface RoomInvitationRepository
        extends JpaRepository<RoomInvitation, Long> {

    List<RoomInvitation>
    findByInvitee_IdAndInvitationStatusOrderByCreatedAtDesc(
            Long inviteeId,
            String invitationStatus
    );

    Optional<RoomInvitation> findByIdAndInvitee_Id(
            Long invitationId,
            Long inviteeId
    );

    Optional<RoomInvitation>
    findFirstByRoom_IdAndInvitee_IdAndInvitationStatusOrderByCreatedAtDesc(
            Long roomId,
            Long inviteeId,
            String invitationStatus
    );
}
