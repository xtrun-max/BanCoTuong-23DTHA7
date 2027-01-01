package com.kydaotranhhung.backend.service;

import org.springframework.stereotype.Service;

import com.kydaotranhhung.backend.dto.HealthResponse;

@Service
public class HealthService {

    public HealthResponse getHealth() {

        return new HealthResponse(
                "UP",
                "KỲ ĐẠO TRANH HÙNG",
                "Backend đang hoạt động"
        );
    }
}