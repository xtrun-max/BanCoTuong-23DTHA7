package com.kydaotranhhung.backend.controller;

import java.util.List;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.kydaotranhhung.backend.dto.ChatMessageResponse;
import com.kydaotranhhung.backend.dto.SendChatMessageRequest;
import com.kydaotranhhung.backend.entity.User;
import com.kydaotranhhung.backend.service.ChatMessageService;
import com.kydaotranhhung.backend.service.UserService;

@RestController
@RequestMapping("/api/rooms/{roomCode}/messages")
public class ChatMessageController {

    private final ChatMessageService chatMessageService;
    private final UserService userService;

    public ChatMessageController(
            ChatMessageService chatMessageService,
            UserService userService) {

        this.chatMessageService = chatMessageService;
        this.userService = userService;
    }

    // GET /api/rooms/{roomCode}/messages
    // Lần đầu: lấy 100 tin nhắn gần nhất.
    // Các lần tiếp theo: truyền afterId bằng ID tin nhắn cuối đã nhận.
    @GetMapping
    public List<ChatMessageResponse> getMessages(
            @PathVariable String roomCode,
            @RequestParam(defaultValue = "0") Long afterId,
            @AuthenticationPrincipal Jwt jwt) {

        User user = userService.findByUsername(jwt.getSubject());

        return chatMessageService.getMessages(
                roomCode,
                user.getId(),
                afterId
        );
    }

    // POST /api/rooms/{roomCode}/messages
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ChatMessageResponse sendMessage(
            @PathVariable String roomCode,
            @Valid @RequestBody SendChatMessageRequest request,
            @AuthenticationPrincipal Jwt jwt) {

        User user = userService.findByUsername(jwt.getSubject());

        return chatMessageService.sendMessage(
                roomCode,
                user.getId(),
                request.messageText()
        );
    }
}
