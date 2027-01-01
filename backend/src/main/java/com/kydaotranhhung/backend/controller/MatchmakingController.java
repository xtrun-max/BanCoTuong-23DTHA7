package com.kydaotranhhung.backend.controller;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import com.kydaotranhhung.backend.service.MatchmakingService;
import com.kydaotranhhung.backend.service.MatchmakingService.MatchmakingStatusResponse;

@RestController
@RequestMapping("/api/matchmaking")
public class MatchmakingController {

    public record JoinMatchmakingRequest(
            Integer timeLimitSeconds,
            Integer incrementSeconds
    ) {}

    private final MatchmakingService matchmakingService;

    public MatchmakingController(MatchmakingService matchmakingService) {
        this.matchmakingService = matchmakingService;
    }

    @PostMapping("/join")
    public MatchmakingStatusResponse join(
            @RequestBody(required = false) JoinMatchmakingRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        Integer timeLimit = request != null ? request.timeLimitSeconds() : 600;
        Integer increment = request != null ? request.incrementSeconds() : 0;
        return matchmakingService.joinQueue(jwt.getSubject(), timeLimit, increment);
    }

    @PostMapping("/leave")
    public MatchmakingStatusResponse leave(@AuthenticationPrincipal Jwt jwt) {
        return matchmakingService.leaveQueue(jwt.getSubject());
    }

    @GetMapping("/status")
    public MatchmakingStatusResponse status(@AuthenticationPrincipal Jwt jwt) {
        return matchmakingService.getStatus(jwt.getSubject());
    }
}
