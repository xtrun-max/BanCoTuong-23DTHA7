
package com.kydaotranhhung.backend.controller;

import java.util.List;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import com.kydaotranhhung.backend.dto.CreateRoomInvitationRequest;
import com.kydaotranhhung.backend.dto.RoomInvitationResponse;
import com.kydaotranhhung.backend.service.RoomInvitationService;

@RestController
@RequestMapping("/api")
public class RoomInvitationController {

    private final RoomInvitationService invitationService;

    public RoomInvitationController(
            RoomInvitationService invitationService) {

        this.invitationService = invitationService;
    }

    // POST /api/rooms/{roomCode}/invitations
    // Chủ phòng gửi lời mời
    @PostMapping("/rooms/{roomCode}/invitations")
    @ResponseStatus(HttpStatus.CREATED)
    public RoomInvitationResponse invitePlayer(
            @PathVariable String roomCode,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody CreateRoomInvitationRequest request) {

        return invitationService.createInvitation(
                roomCode,
                jwt.getSubject(),
                request.inviteeUsername()
        );
    }

    // GET /api/invitations/pending
    // Xem lời mời đang chờ
    @GetMapping("/invitations/pending")
    public List<RoomInvitationResponse> getPendingInvitations(
            @AuthenticationPrincipal Jwt jwt) {

        return invitationService.getPendingInvitations(
                jwt.getSubject()
        );
    }

    // POST /api/invitations/{invitationId}/accept
    // Chấp nhận lời mời
    @PostMapping("/invitations/{invitationId}/accept")
    public RoomInvitationResponse acceptInvitation(
            @PathVariable Long invitationId,
            @AuthenticationPrincipal Jwt jwt) {

        return invitationService.acceptInvitation(
                invitationId,
                jwt.getSubject()
        );
    }

    // POST /api/invitations/{invitationId}/decline
    // Từ chối lời mời
    @PostMapping("/invitations/{invitationId}/decline")
    public RoomInvitationResponse declineInvitation(
            @PathVariable Long invitationId,
            @AuthenticationPrincipal Jwt jwt) {

        return invitationService.declineInvitation(
                invitationId,
                jwt.getSubject()
        );
    }
}
