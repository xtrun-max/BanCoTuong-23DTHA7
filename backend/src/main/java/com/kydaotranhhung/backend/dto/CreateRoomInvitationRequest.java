
package com.kydaotranhhung.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateRoomInvitationRequest(

    @NotBlank(message = "Username người được mời không được để trống")
    @Size(max = 50, message = "Username không được vượt quá 50 ký tự")
    String inviteeUsername

) {}
