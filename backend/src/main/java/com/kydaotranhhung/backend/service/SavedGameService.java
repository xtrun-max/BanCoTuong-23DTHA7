package com.kydaotranhhung.backend.service;

import java.util.List;
import java.util.Locale;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import tools.jackson.databind.ObjectMapper;

import com.kydaotranhhung.backend.dto.SavedGameRequest;
import com.kydaotranhhung.backend.dto.SavedGameResponse;
import com.kydaotranhhung.backend.entity.ChessMatch;
import com.kydaotranhhung.backend.entity.SavedGame;
import com.kydaotranhhung.backend.entity.User;
import com.kydaotranhhung.backend.repository.ChessMatchRepository;
import com.kydaotranhhung.backend.repository.SavedGameRepository;

@Service
@Transactional
public class SavedGameService {

    private final SavedGameRepository savedGameRepository;
    private final ChessMatchRepository chessMatchRepository;
    private final UserService userService;
    private final ObjectMapper objectMapper;

    public SavedGameService(
            SavedGameRepository savedGameRepository,
            ChessMatchRepository chessMatchRepository,
            UserService userService,
            ObjectMapper objectMapper) {
        this.savedGameRepository = savedGameRepository;
        this.chessMatchRepository = chessMatchRepository;
        this.userService = userService;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public List<SavedGameResponse> listMySavedGames(String username) {
        User user = userService.findByUsername(username);
        return savedGameRepository.findByUser_IdOrderByUpdatedAtDesc(user.getId())
                .stream()
                .map(SavedGameResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public SavedGameResponse getSavedGame(Long id, String username) {
        User user = userService.findByUsername(username);
        SavedGame sg = savedGameRepository.findByIdAndUser_Id(id, user.getId())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy ván cờ đã lưu"));
        return SavedGameResponse.from(sg);
    }

    public SavedGameResponse createSavedGame(String username, SavedGameRequest req) {
        if (req == null) {
            throw new IllegalArgumentException("Dữ liệu lưu ván không hợp lệ");
        }
        User user = userService.findByUsername(username);

        String saveName = req.saveName() == null ? "" : req.saveName().trim();
        if (saveName.isEmpty() || saveName.length() > 100) {
            throw new IllegalArgumentException("Tên ván lưu phải từ 1 đến 100 ký tự");
        }

        String mode = req.gameMode() == null ? "COMPUTER" : req.gameMode().trim().toUpperCase(Locale.ROOT);
        if (!mode.equals("COMPUTER") && !mode.equals("LOCAL") && !mode.equals("ONLINE")) {
            throw new IllegalArgumentException("Chế độ chơi không hợp lệ (COMPUTER, LOCAL, ONLINE)");
        }

        String turn = req.currentTurn() == null ? "RED" : req.currentTurn().trim().toUpperCase(Locale.ROOT);
        if (!turn.equals("RED") && !turn.equals("BLACK")) {
            throw new IllegalArgumentException("Lượt đi không hợp lệ (RED hoặc BLACK)");
        }

        if (req.boardState() == null || !req.boardState().isArray()) {
            throw new IllegalArgumentException("Trạng thái bàn cờ không hợp lệ");
        }

        SavedGame sg = new SavedGame();
        sg.setUser(user);
        sg.setSaveName(saveName);
        sg.setGameMode(mode);
        sg.setCurrentTurn(turn);
        sg.setBoardState(req.boardState());
        sg.setLastMove(req.lastMove());
        sg.setMoveHistory(req.moveHistory() != null ? req.moveHistory() : objectMapper.createArrayNode());
        sg.setAiDifficulty(req.aiDifficulty());

        if (req.matchId() != null) {
            ChessMatch match = chessMatchRepository.findById(req.matchId()).orElse(null);
            sg.setMatch(match);
        }

        return SavedGameResponse.from(savedGameRepository.save(sg));
    }

    public void deleteSavedGame(Long id, String username) {
        User user = userService.findByUsername(username);
        SavedGame sg = savedGameRepository.findByIdAndUser_Id(id, user.getId())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy ván cờ đã lưu"));
        savedGameRepository.delete(sg);
    }
}
