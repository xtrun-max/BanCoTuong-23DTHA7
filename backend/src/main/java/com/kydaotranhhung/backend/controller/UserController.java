
package com.kydaotranhhung.backend.controller;

import com.kydaotranhhung.backend.dto.UpdateProfileRequest;
import com.kydaotranhhung.backend.dto.UserResponse;
import com.kydaotranhhung.backend.entity.User;
import com.kydaotranhhung.backend.service.UserService;

import jakarta.validation.Valid;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    // PATCH /api/users/me
    // Cập nhật hồ sơ người dùng hiện tại
    @PatchMapping("/me")
    public ResponseEntity<UserResponse> updateMyProfile(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody UpdateProfileRequest request) {

        User updatedUser = userService.updateProfile(
                jwt.getSubject(),
                request.displayName(),
                request.avatarUrl()
        );

        return ResponseEntity.ok(
                UserResponse.from(updatedUser)
        );
    }
}
