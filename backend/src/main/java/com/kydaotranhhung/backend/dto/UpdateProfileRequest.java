
package com.kydaotranhhung.backend.dto;

import jakarta.validation.constraints.Size;

public record UpdateProfileRequest(

    @Size(max = 80, message = "Tên hiển thị tối đa 80 ký tự")
    String displayName,

    @Size(max = 500, message = "Đường dẫn avatar tối đa 500 ký tự")
    String avatarUrl

) {
}
