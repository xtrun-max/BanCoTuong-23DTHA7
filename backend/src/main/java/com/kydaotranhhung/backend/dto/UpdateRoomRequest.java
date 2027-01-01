package com.kydaotranhhung.backend.dto;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

public record UpdateRoomRequest(

    @Size(max = 100, message = "Tên phòng tối đa 100 ký tự")
    String roomName,

    @Pattern(
        regexp = "(?i)PUBLIC|PRIVATE",
        message = "Chế độ phòng chỉ được là PUBLIC hoặc PRIVATE"
    )
    String visibility,

    @Positive(message = "Thời gian mỗi bên phải lớn hơn 0")
    Integer timeLimitSeconds,

    @PositiveOrZero(message = "Thời gian cộng thêm không được âm")
    Integer incrementSeconds,

    @Size(max = 64, message = "Mật khẩu phòng tối đa 64 ký tự")
    String password

) {
}