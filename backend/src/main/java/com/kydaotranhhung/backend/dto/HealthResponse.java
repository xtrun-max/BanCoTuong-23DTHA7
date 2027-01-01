package com.kydaotranhhung.backend.dto;

public record HealthResponse(
        String status,
        String application,
        String message
) {
}