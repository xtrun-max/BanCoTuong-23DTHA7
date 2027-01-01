
package com.kydaotranhhung.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LoginRequest(

    @NotBlank(message = "Vui lòng nhập username hoặc email")
    String usernameOrEmail,

    @NotBlank(message = "Vui lòng nhập mật khẩu")
    @Size(max = 72, message = "Mật khẩu không được vượt quá 72 ký tự")
    String password

) {
}
