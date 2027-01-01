
package com.kydaotranhhung.backend.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RegisterRequest(

    @NotBlank(message = "Username không được để trống")
    @Size(max = 50, message = "Username tối đa 50 ký tự")
    String username,

    @NotBlank(message = "Email không được để trống")
    @Email(message = "Email không hợp lệ")
    @Size(max = 254, message = "Email tối đa 254 ký tự")
    String email,

    @NotBlank(message = "Mật khẩu không được để trống")
    @Size(min = 8, max = 72,
          message = "Mật khẩu phải có từ 8 đến 72 ký tự")
    String password,

    @NotBlank(message = "Tên hiển thị không được để trống")
    @Size(max = 80, message = "Tên hiển thị tối đa 80 ký tự")
    String displayName

) {
}
