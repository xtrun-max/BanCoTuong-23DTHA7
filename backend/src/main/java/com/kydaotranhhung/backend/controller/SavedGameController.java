package com.kydaotranhhung.backend.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import com.kydaotranhhung.backend.dto.SavedGameRequest;
import com.kydaotranhhung.backend.dto.SavedGameResponse;
import com.kydaotranhhung.backend.service.SavedGameService;

@RestController
@RequestMapping("/api/saved-games")
public class SavedGameController {

    private final SavedGameService savedGameService;

    public SavedGameController(SavedGameService savedGameService) {
        this.savedGameService = savedGameService;
    }

    @GetMapping
    public List<SavedGameResponse> list(@AuthenticationPrincipal Jwt jwt) {
        return savedGameService.listMySavedGames(jwt.getSubject());
    }

    @GetMapping("/{id}")
    public SavedGameResponse getOne(
            @PathVariable Long id,
            @AuthenticationPrincipal Jwt jwt) {
        return savedGameService.getSavedGame(id, jwt.getSubject());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SavedGameResponse create(
            @RequestBody SavedGameRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return savedGameService.createSavedGame(jwt.getSubject(), request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(
            @PathVariable Long id,
            @AuthenticationPrincipal Jwt jwt) {
        savedGameService.deleteSavedGame(id, jwt.getSubject());
    }
}
