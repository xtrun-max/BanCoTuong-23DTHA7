package com.kydaotranhhung.backend.service;

import org.springframework.stereotype.Service;

import com.kydaotranhhung.backend.entity.ChessMatch;
import com.kydaotranhhung.backend.entity.User;
import com.kydaotranhhung.backend.repository.UserRepository;

@Service
public class EloRatingService {

    private static final int K_FACTOR = 32;
    private static final int MIN_RATING = 100;

    private final UserRepository userRepository;

    public EloRatingService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    /**
     * Cập nhật điểm ELO và thống kê thắng/thua/hòa cho hai kỳ thủ khi trận đấu kết thúc.
     * Không áp dụng cho trận ABORTED.
     */
    public void applyMatchResult(ChessMatch match) {
        if (match == null) {
            return;
        }

        String status = match.getMatchStatus();
        double redScore;

        if ("RED_WON".equalsIgnoreCase(status)) {
            redScore = 1.0;
        } else if ("BLACK_WON".equalsIgnoreCase(status)) {
            redScore = 0.0;
        } else if ("DRAW".equalsIgnoreCase(status)) {
            redScore = 0.5;
        } else {
            return;
        }

        // Tránh tính ELO hai lần nếu trận đã được tính
        if (match.getRedRatingChange() != null) {
            return;
        }

        User red = match.getRedUser();
        User black = match.getBlackUser();

        int redBefore = red.getEloRating();
        int blackBefore = black.getEloRating();

        double expectedRed = 1.0 / (1.0 + Math.pow(10.0, (blackBefore - redBefore) / 400.0));
        double expectedBlack = 1.0 - expectedRed;

        int redChange = (int) Math.round(K_FACTOR * (redScore - expectedRed));
        int blackChange = (int) Math.round(K_FACTOR * ((1.0 - redScore) - expectedBlack));

        int redAfter = Math.max(MIN_RATING, redBefore + redChange);
        int blackAfter = Math.max(MIN_RATING, blackBefore + blackChange);

        redChange = redAfter - redBefore;
        blackChange = blackAfter - blackBefore;

        red.setEloRating(redAfter);
        red.setGamesPlayed(red.getGamesPlayed() + 1);

        black.setEloRating(blackAfter);
        black.setGamesPlayed(black.getGamesPlayed() + 1);

        if (redScore == 1.0) {
            red.setWins(red.getWins() + 1);
            black.setLosses(black.getLosses() + 1);
        } else if (redScore == 0.0) {
            red.setLosses(red.getLosses() + 1);
            black.setWins(black.getWins() + 1);
        } else {
            red.setDraws(red.getDraws() + 1);
            black.setDraws(black.getDraws() + 1);
        }

        userRepository.save(red);
        userRepository.save(black);

        match.setRedRatingBefore(redBefore);
        match.setBlackRatingBefore(blackBefore);
        match.setRedRatingChange(redChange);
        match.setBlackRatingChange(blackChange);
    }
}
