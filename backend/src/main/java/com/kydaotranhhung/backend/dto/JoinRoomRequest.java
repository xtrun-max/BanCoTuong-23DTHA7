package com.kydaotranhhung.backend.dto;

import jakarta.validation.constraints.Size;

public record JoinRoomRequest(

    @Size(max = 64, message = "Mật khẩu phòng tối đa 64 ký tự")
    String password

) {
}