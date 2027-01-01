package com.kydaotranhhung.backend.controller;

import com.kydaotranhhung.backend.dto.ReadyRequest;
import com.kydaotranhhung.backend.dto.RoomLobbyResponse;
import com.kydaotranhhung.backend.dto.MatchResponse;

import java.util.List;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.ResponseStatus;

import com.kydaotranhhung.backend.dto.CreateRoomRequest;
import com.kydaotranhhung.backend.dto.JoinRoomRequest;
import com.kydaotranhhung.backend.dto.JoinRoomResponse;
import com.kydaotranhhung.backend.dto.RoomActionResponse;
import com.kydaotranhhung.backend.dto.RoomResponse;
import com.kydaotranhhung.backend.dto.UpdateRoomRequest;
import com.kydaotranhhung.backend.entity.Room;
import com.kydaotranhhung.backend.entity.RoomMember;
import com.kydaotranhhung.backend.entity.User;
import com.kydaotranhhung.backend.service.RoomService;
import com.kydaotranhhung.backend.service.RoomMemberService;
import com.kydaotranhhung.backend.service.RoomManagementService;
import com.kydaotranhhung.backend.service.UserService;

@RestController
@RequestMapping("/api/rooms")
public class RoomController {

    private final RoomService roomService;
    private final RoomMemberService roomMemberService;
    private final RoomManagementService roomManagementService;
    private final UserService userService;

    public RoomController(
            RoomService roomService,
            RoomMemberService roomMemberService,
            RoomManagementService roomManagementService,
            UserService userService) {

        this.roomService = roomService;
        this.roomMemberService = roomMemberService;
        this.roomManagementService = roomManagementService;
        this.userService = userService;
    }

    // POST /api/rooms - Tạo phòng mới
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public RoomResponse createRoom(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody CreateRoomRequest request) {

        User creator = userService.findByUsername(jwt.getSubject());

        Room room = roomService.createRoom(
                creator.getId(),
                request
        );

        long currentPlayers =
                roomMemberService.countMembers(room.getId());

        return RoomResponse.from(room, currentPlayers);
    }

    // GET /api/rooms - Danh sách phòng công khai đang chờ
    @GetMapping
    public List<RoomResponse> getPublicRooms() {

        return roomService.getPublicWaitingRooms()
                .stream()
                .map(room -> RoomResponse.from(
                        room,
                        roomMemberService.countMembers(room.getId())
                ))
                .toList();
    }

    // GET /api/rooms/live - Danh sách phòng công khai đang thi đấu (cho người xem)
    @GetMapping("/live")
    public List<RoomResponse> getLiveRooms() {

        return roomService.getPublicPlayingRooms()
                .stream()
                .map(room -> RoomResponse.from(
                        room,
                        roomMemberService.countMembers(room.getId())
                ))
                .toList();
    }

    // GET /api/rooms/{roomCode} - Tìm phòng bằng mã
    @GetMapping("/{roomCode}")
    public RoomResponse getRoomByCode(
            @PathVariable String roomCode) {

        Room room = roomService.getRoomByCode(roomCode);

        long currentPlayers =
                roomMemberService.countMembers(room.getId());

        return RoomResponse.from(room, currentPlayers);
    }

    // POST /api/rooms/{roomCode}/join - Tham gia phòng
    @PostMapping("/{roomCode}/join")
    public JoinRoomResponse joinRoom(
            @PathVariable String roomCode,
            @Valid @RequestBody(required = false)
                    JoinRoomRequest request,
            @AuthenticationPrincipal Jwt jwt) {

        User user = userService.findByUsername(jwt.getSubject());

        String password = request == null
                ? null
                : request.password();

        RoomMember member = roomMemberService.joinRoom(
                roomCode,
                user.getId(),
                password
        );

        Room room = roomService.getRoomByCode(roomCode);

        long currentPlayers =
                roomMemberService.countMembers(room.getId());

        return new JoinRoomResponse(
                RoomResponse.from(room, currentPlayers),
                member.getPlayerColor(),
                "Tham gia phòng thành công"
        );
    }

    // POST /api/rooms/{roomCode}/leave - Rời phòng
    @PostMapping("/{roomCode}/leave")
    public RoomActionResponse leaveRoom(
            @PathVariable String roomCode,
            @AuthenticationPrincipal Jwt jwt) {

        User user = userService.findByUsername(jwt.getSubject());

        return roomManagementService.leaveRoom(
                roomCode,
                user.getId()
        );
    }

    // POST /api/rooms/{roomCode}/close - Đóng phòng
    @PostMapping("/{roomCode}/close")
    public RoomActionResponse closeRoom(
            @PathVariable String roomCode,
            @AuthenticationPrincipal Jwt jwt) {

        User user = userService.findByUsername(jwt.getSubject());

        return roomManagementService.closeRoom(
                roomCode,
                user.getId()
        );
    }

    // DELETE /api/rooms/{roomCode}/members/{targetUserId}
    // Chủ phòng loại thành viên
    @DeleteMapping("/{roomCode}/members/{targetUserId}")
    public RoomActionResponse kickMember(
            @PathVariable String roomCode,
            @PathVariable Long targetUserId,
            @AuthenticationPrincipal Jwt jwt) {

        User host = userService.findByUsername(jwt.getSubject());

        return roomManagementService.kickMember(
                roomCode,
                host.getId(),
                targetUserId
        );
    }

    // PATCH /api/rooms/{roomCode} - Chỉnh sửa cấu hình phòng
    @PatchMapping("/{roomCode}")
    public RoomActionResponse updateRoom(
            @PathVariable String roomCode,
            @Valid @RequestBody UpdateRoomRequest request,
            @AuthenticationPrincipal Jwt jwt) {

        User host = userService.findByUsername(jwt.getSubject());

        return roomManagementService.updateRoom(
                roomCode,
                host.getId(),
                request
        );
    }

    // GET /api/rooms/{roomCode}/lobby
        // Xem phòng chờ và trạng thái thành viên
        @GetMapping("/{roomCode}/lobby")
        public RoomLobbyResponse getLobby(
                @PathVariable String roomCode,
                @AuthenticationPrincipal Jwt jwt) {

        User user = userService.findByUsername(jwt.getSubject());

        return roomManagementService.getLobby(
                roomCode,
                user.getId()
        );
        }

        // POST /api/rooms/{roomCode}/ready
        // Đánh dấu sẵn sàng hoặc bỏ sẵn sàng
        @PostMapping("/{roomCode}/ready")
        public RoomLobbyResponse setReady(
                @PathVariable String roomCode,
                @Valid @RequestBody ReadyRequest request,
                @AuthenticationPrincipal Jwt jwt) {

        User user = userService.findByUsername(jwt.getSubject());

        return roomManagementService.setReady(
                roomCode,
                user.getId(),
                request.ready()
        );
        }

        // POST /api/rooms/{roomCode}/start
        // Chủ phòng bắt đầu trận đấu
        @PostMapping("/{roomCode}/start")
        public MatchResponse startMatch(
                @PathVariable String roomCode,
                @AuthenticationPrincipal Jwt jwt) {

        User user = userService.findByUsername(jwt.getSubject());

        return roomManagementService.startMatch(
                roomCode,
                user.getId()
        );
        }
}