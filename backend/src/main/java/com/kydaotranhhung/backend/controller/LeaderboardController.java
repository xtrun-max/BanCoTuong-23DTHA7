package com.kydaotranhhung.backend.controller;

import java.util.ArrayList;
import java.util.List;

import org.springframework.data.domain.PageRequest;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import com.kydaotranhhung.backend.dto.LeaderboardEntryResponse;
import com.kydaotranhhung.backend.entity.User;
import com.kydaotranhhung.backend.repository.UserRepository;
import com.kydaotranhhung.backend.service.UserService;

@RestController
@RequestMapping("/api")
public class LeaderboardController {

    private final UserRepository userRepository;
    private final UserService userService;

    public LeaderboardController(
            UserRepository userRepository,
            UserService userService) {
        this.userRepository = userRepository;
        this.userService = userService;
    }

    // GET /api/leaderboard?limit=50
    @GetMapping("/leaderboard")
    public List<LeaderboardEntryResponse> getLeaderboard(
            @RequestParam(defaultValue = "50") int limit) {

        int safeLimit = Math.max(1, Math.min(limit, 100));
        List<User> topUsers = userRepository.findLeaderboard(PageRequest.of(0, safeLimit));

        List<LeaderboardEntryResponse> result = new ArrayList<>(topUsers.size());
        for (int i = 0; i < topUsers.size(); i++) {
            result.add(LeaderboardEntryResponse.from(topUsers.get(i), i + 1));
        }
        return result;
    }

    // GET /api/users/{username}/stats
    @GetMapping("/users/{username}/stats")
    public LeaderboardEntryResponse getUserStats(
            @PathVariable String username,
            @AuthenticationPrincipal Jwt jwt) {

        userService.findByUsername(jwt.getSubject());
        User target = userService.findByUsername(username);
        return LeaderboardEntryResponse.from(target, 0);
    }
}
