package com.kydaotranhhung.backend.controller;

import java.util.List;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import com.kydaotranhhung.backend.dto.MatchResponse;
import com.kydaotranhhung.backend.dto.MoveResponse;
import com.kydaotranhhung.backend.entity.User;
import com.kydaotranhhung.backend.service.MatchService;
import com.kydaotranhhung.backend.service.UserService;

@RestController
@RequestMapping("/api")
public class MatchController {

    private final MatchService matchService;
    private final UserService userService;

    public MatchController(
            MatchService matchService,
            UserService userService) {

        this.matchService = matchService;
        this.userService = userService;
    }

    // GET /api/rooms/{roomCode}/match
    // Lấy trận đấu đang diễn ra trong phòng (dành cho thành viên)
    @GetMapping("/rooms/{roomCode}/match")
    public MatchResponse getActiveMatch(
            @PathVariable String roomCode,
            @AuthenticationPrincipal Jwt jwt) {

        User user = userService.findByUsername(jwt.getSubject());
        return matchService.getActiveMatch(roomCode, user.getId());
    }

    // GET /api/rooms/{roomCode}/spectate
    // Xem trận đấu trực tiếp (không cần là thành viên phòng)
    @GetMapping("/rooms/{roomCode}/spectate")
    public MatchResponse spectateMatch(
            @PathVariable String roomCode,
            @AuthenticationPrincipal Jwt jwt) {

        userService.findByUsername(jwt.getSubject());
        return matchService.getSpectateMatch(roomCode);
    }

    // POST /api/rooms/{roomCode}/rematch
    @PostMapping("/rooms/{roomCode}/rematch")
    public MatchResponse requestRematch(
            @PathVariable String roomCode,
            @AuthenticationPrincipal Jwt jwt) {

        User user = userService.findByUsername(jwt.getSubject());
        return matchService.requestRematch(roomCode, user.getId());
    }

    // POST /api/rooms/{roomCode}/resign - Đầu hàng
    @PostMapping("/rooms/{roomCode}/resign")
    public MatchResponse resign(
            @PathVariable String roomCode,
            @AuthenticationPrincipal Jwt jwt) {

        User user = userService.findByUsername(jwt.getSubject());
        return matchService.resign(roomCode, user.getId());
    }

    // POST /api/rooms/{roomCode}/draw-offer - Đề nghị hòa
    @PostMapping("/rooms/{roomCode}/draw-offer")
    public MatchResponse offerDraw(
            @PathVariable String roomCode,
            @AuthenticationPrincipal Jwt jwt) {

        User user = userService.findByUsername(jwt.getSubject());
        return matchService.offerDraw(roomCode, user.getId());
    }

    // POST /api/rooms/{roomCode}/draw-accept - Chấp nhận hòa
    @PostMapping("/rooms/{roomCode}/draw-accept")
    public MatchResponse acceptDraw(
            @PathVariable String roomCode,
            @AuthenticationPrincipal Jwt jwt) {

        User user = userService.findByUsername(jwt.getSubject());
        return matchService.respondDraw(roomCode, user.getId(), true);
    }

    // POST /api/rooms/{roomCode}/draw-decline - Từ chối / hủy đề nghị hòa
    @PostMapping("/rooms/{roomCode}/draw-decline")
    public MatchResponse declineDraw(
            @PathVariable String roomCode,
            @AuthenticationPrincipal Jwt jwt) {

        User user = userService.findByUsername(jwt.getSubject());
        return matchService.respondDraw(roomCode, user.getId(), false);
    }

    // POST /api/rooms/{roomCode}/undo-offer - Xin đi lại nước vừa đánh (BAN-32, BAN-33)
    @PostMapping("/rooms/{roomCode}/undo-offer")
    public MatchResponse offerUndo(
            @PathVariable String roomCode,
            @AuthenticationPrincipal Jwt jwt) {

        User user = userService.findByUsername(jwt.getSubject());
        return matchService.offerUndo(roomCode, user.getId());
    }

    // POST /api/rooms/{roomCode}/undo-accept - Đồng ý cho đối thủ đi lại
    @PostMapping("/rooms/{roomCode}/undo-accept")
    public MatchResponse acceptUndo(
            @PathVariable String roomCode,
            @AuthenticationPrincipal Jwt jwt) {

        User user = userService.findByUsername(jwt.getSubject());
        return matchService.respondUndo(roomCode, user.getId(), true);
    }

    // POST /api/rooms/{roomCode}/undo-decline - Từ chối / hủy yêu cầu xin đi lại
    @PostMapping("/rooms/{roomCode}/undo-decline")
    public MatchResponse declineUndo(
            @PathVariable String roomCode,
            @AuthenticationPrincipal Jwt jwt) {

        User user = userService.findByUsername(jwt.getSubject());
        return matchService.respondUndo(roomCode, user.getId(), false);
    }

    // POST /api/rooms/{roomCode}/abort - Hủy trận (<= 2 nước đi)
    @PostMapping("/rooms/{roomCode}/abort")
    public MatchResponse abortMatch(
            @PathVariable String roomCode,
            @AuthenticationPrincipal Jwt jwt) {

        User user = userService.findByUsername(jwt.getSubject());
        return matchService.abortMatch(roomCode, user.getId());
    }

    // GET /api/matches/me - Lịch sử trận đấu của bản thân
    @GetMapping("/matches/me")
    public List<MatchResponse> getMyMatchHistory(
            @RequestParam(defaultValue = "30") int limit,
            @AuthenticationPrincipal Jwt jwt) {

        User user = userService.findByUsername(jwt.getSubject());
        return matchService.getMatchHistory(user.getId(), limit);
    }

    // GET /api/matches/{matchId} - Chi tiết một trận đấu
    @GetMapping("/matches/{matchId}")
    public MatchResponse getMatchDetail(
            @PathVariable Long matchId,
            @AuthenticationPrincipal Jwt jwt) {

        userService.findByUsername(jwt.getSubject());
        return matchService.getMatchDetail(matchId);
    }

    // GET /api/matches/{matchId}/moves - Danh sách nước đi để xem lại ván cờ
    @GetMapping("/matches/{matchId}/moves")
    public List<MoveResponse> getMatchMoves(
            @PathVariable Long matchId,
            @AuthenticationPrincipal Jwt jwt) {

        userService.findByUsername(jwt.getSubject());
        return matchService.getMatchMoves(matchId);
    }
}
