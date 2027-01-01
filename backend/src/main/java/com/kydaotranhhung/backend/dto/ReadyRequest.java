package com.kydaotranhhung.backend.dto;

import jakarta.validation.constraints.NotNull;

public record ReadyRequest(
    @NotNull(message = "Trạng thái sẵn sàng không được để trống")
    Boolean ready
) {
}