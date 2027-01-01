
package com.kydaotranhhung.backend.controller;

import jakarta.validation.Valid;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import com.kydaotranhhung.backend.dto.MakeMoveRequest;
import com.kydaotranhhung.backend.dto.MakeMoveResponse;
import com.kydaotranhhung.backend.entity.User;
import com.kydaotranhhung.backend.service.MatchService;
import com.kydaotranhhung.backend.service.UserService;

@RestController
@RequestMapping("/api/rooms/{roomCode}/moves")
public class MoveController {

    private final MatchService matchService;
    private final UserService userService;

    public MoveController(
            MatchService matchService,
            UserService userService) {

        this.matchService = matchService;
        this.userService = userService;
    }

    // POST /api/rooms/{roomCode}/moves
    // Gửi một nước đi lên Backend
    @PostMapping
    public MakeMoveResponse makeMove(
            @PathVariable String roomCode,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody MakeMoveRequest request) {

        User user = userService.findByUsername(jwt.getSubject());

        return matchService.makeMove(
                roomCode,
                user.getId(),
                request
        );
    }
}
