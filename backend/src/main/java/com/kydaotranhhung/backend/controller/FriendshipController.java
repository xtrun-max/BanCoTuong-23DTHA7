package com.kydaotranhhung.backend.controller;

import java.util.List;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import com.kydaotranhhung.backend.dto.FriendshipResponse;
import com.kydaotranhhung.backend.dto.SendFriendRequest;
import com.kydaotranhhung.backend.dto.UserSearchResponse;
import com.kydaotranhhung.backend.service.FriendshipService;

@RestController
@RequestMapping("/api")
public class FriendshipController {

    private final FriendshipService friendshipService;

    public FriendshipController(
            FriendshipService friendshipService) {

        this.friendshipService = friendshipService;
    }

    // ========================================================
    // 1. TÌM KIẾM NGƯỜI CHƠI
    // GET /api/users/search?q=keyword
    // ========================================================

    @GetMapping("/users/search")
    public List<UserSearchResponse> searchUsers(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam("q") String keyword) {

        return friendshipService.searchUsers(
                jwt.getSubject(),
                keyword
        );
    }

    // ========================================================
    // 2. GỬI LỜI MỜI KẾT BẠN
    // POST /api/friends/requests
    // ========================================================

    @PostMapping("/friends/requests")
    @ResponseStatus(HttpStatus.CREATED)
    public FriendshipResponse sendRequest(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody SendFriendRequest request) {

        return friendshipService.sendRequest(
                jwt.getSubject(),
                request.username()
        );
    }

    // ========================================================
    // 3. LẤY DANH SÁCH BẠN BÈ
    // GET /api/friends
    // ========================================================

    @GetMapping("/friends")
    public List<FriendshipResponse> getFriends(
            @AuthenticationPrincipal Jwt jwt) {

        return friendshipService.getFriends(
                jwt.getSubject()
        );
    }

    // ========================================================
    // 4. LẤY LỜI MỜI KẾT BẠN ĐẾN
    // GET /api/friends/requests/incoming
    // ========================================================

    @GetMapping("/friends/requests/incoming")
    public List<FriendshipResponse> getIncomingRequests(
            @AuthenticationPrincipal Jwt jwt) {

        return friendshipService.getIncomingRequests(
                jwt.getSubject()
        );
    }

    // ========================================================
    // 5. LẤY LỜI MỜI KẾT BẠN ĐÃ GỬI
    // GET /api/friends/requests/outgoing
    // ========================================================

    @GetMapping("/friends/requests/outgoing")
    public List<FriendshipResponse> getOutgoingRequests(
            @AuthenticationPrincipal Jwt jwt) {

        return friendshipService.getOutgoingRequests(
                jwt.getSubject()
        );
    }

    // ========================================================
    // 6. CHẤP NHẬN LỜI MỜI
    // POST /api/friends/requests/{requestId}/accept
    // ========================================================

    @PostMapping("/friends/requests/{requestId}/accept")
    public FriendshipResponse acceptRequest(
            @PathVariable Long requestId,
            @AuthenticationPrincipal Jwt jwt) {

        return friendshipService.acceptRequest(
                requestId,
                jwt.getSubject()
        );
    }

    // ========================================================
    // 7. TỪ CHỐI LỜI MỜI
    // POST /api/friends/requests/{requestId}/decline
    // ========================================================

    @PostMapping("/friends/requests/{requestId}/decline")
    public FriendshipResponse declineRequest(
            @PathVariable Long requestId,
            @AuthenticationPrincipal Jwt jwt) {

        return friendshipService.declineRequest(
                requestId,
                jwt.getSubject()
        );
    }

    // ========================================================
    // 8. HỦY LỜI MỜI ĐÃ GỬI
    // DELETE /api/friends/requests/{requestId}
    // ========================================================

    @DeleteMapping("/friends/requests/{requestId}")
    public ResponseEntity<Void> cancelRequest(
            @PathVariable Long requestId,
            @AuthenticationPrincipal Jwt jwt) {

        friendshipService.cancelRequest(
                requestId,
                jwt.getSubject()
        );

        return ResponseEntity.noContent().build();
    }

    // ========================================================
    // 9. HỦY KẾT BẠN
    // DELETE /api/friends/{friendUserId}
    // ========================================================

    @DeleteMapping("/friends/{friendUserId}")
    public ResponseEntity<Void> removeFriend(
            @PathVariable Long friendUserId,
            @AuthenticationPrincipal Jwt jwt) {

        friendshipService.removeFriend(
                friendUserId,
                jwt.getSubject()
        );

        return ResponseEntity.noContent().build();
    }
}