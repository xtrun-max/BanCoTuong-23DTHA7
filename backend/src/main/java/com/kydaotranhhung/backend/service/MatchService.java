
package com.kydaotranhhung.backend.service;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;

import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import com.kydaotranhhung.backend.dto.MakeMoveRequest;
import com.kydaotranhhung.backend.dto.MakeMoveResponse;
import com.kydaotranhhung.backend.dto.MatchResponse;
import com.kydaotranhhung.backend.dto.MoveResponse;

import com.kydaotranhhung.backend.entity.ChessMatch;
import com.kydaotranhhung.backend.entity.Move;
import com.kydaotranhhung.backend.entity.Room;
import com.kydaotranhhung.backend.entity.RoomMember;
import com.kydaotranhhung.backend.entity.User;

import com.kydaotranhhung.backend.repository.ChessMatchRepository;
import com.kydaotranhhung.backend.repository.MoveRepository;
import com.kydaotranhhung.backend.repository.RoomMemberRepository;
import com.kydaotranhhung.backend.repository.RoomRepository;

import com.kydaotranhhung.backend.service.XiangqiRulesService.GameStatus;
import com.kydaotranhhung.backend.service.XiangqiRulesService.MoveResult;

@Service
public class MatchService {

    private final ChessMatchRepository chessMatchRepository;
    private final MoveRepository moveRepository;
    private final RoomRepository roomRepository;
    private final RoomMemberRepository roomMemberRepository;
    private final XiangqiRulesService xiangqiRulesService;
    private final ObjectMapper objectMapper;
    private final EloRatingService eloRatingService;
    private final RoomRealtimeService roomRealtimeService;
    private final MatchDisconnectService matchDisconnectService;
    private final MatchInteractionService matchInteractionService;

    public MatchService(
            ChessMatchRepository chessMatchRepository,
            MoveRepository moveRepository,
            RoomRepository roomRepository,
            RoomMemberRepository roomMemberRepository,
            XiangqiRulesService xiangqiRulesService,
            ObjectMapper objectMapper,
            EloRatingService eloRatingService,
            RoomRealtimeService roomRealtimeService,
            MatchDisconnectService matchDisconnectService,
            MatchInteractionService matchInteractionService) {

        this.chessMatchRepository = chessMatchRepository;
        this.moveRepository = moveRepository;
        this.roomRepository = roomRepository;
        this.roomMemberRepository = roomMemberRepository;
        this.xiangqiRulesService = xiangqiRulesService;
        this.objectMapper = objectMapper;
        this.eloRatingService = eloRatingService;
        this.roomRealtimeService = roomRealtimeService;
        this.matchDisconnectService = matchDisconnectService;
        this.matchInteractionService = matchInteractionService;
    }

    private MatchResponse toMatchResponse(ChessMatch match) {
        return MatchResponse.from(
                match,
                matchInteractionService.getUndoOfferedBy(match.getId())
        );
    }

    // ========================================================
    // 1. KHỞI TẠO TRẬN ĐẤU KHI PHÒNG ĐỦ HAI NGƯỜI
    // ========================================================

    @Transactional
    public ChessMatch startMatchIfReady(Long roomId) {

        Room room = roomRepository.findById(roomId)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Không tìm thấy phòng"));

        // Không tạo trùng trận đấu đang diễn ra
        ChessMatch existingMatch = chessMatchRepository
                .findFirstByRoom_IdAndMatchStatus(
                        roomId, "PLAYING")
                .orElse(null);

        if (existingMatch != null) {
            return existingMatch;
        }

        if (!"WAITING".equalsIgnoreCase(room.getRoomStatus())) {
            throw new IllegalArgumentException(
                    "Phòng không ở trạng thái chờ");
        }

        List<RoomMember> members =
                roomMemberRepository.findByRoom_Id(roomId);

        if (members.size() < 2) {
            return null;
        }

        if (members.size() != 2) {
            throw new IllegalArgumentException(
                    "Số người chơi trong phòng không hợp lệ");
        }

        User redUser = null;
        User blackUser = null;

        for (RoomMember member : members) {

            if ("RED".equalsIgnoreCase(member.getPlayerColor())) {
                redUser = member.getUser();

            } else if ("BLACK".equalsIgnoreCase(member.getPlayerColor())) {
                blackUser = member.getUser();
            }
        }

        if (redUser == null || blackUser == null) {
            throw new IllegalArgumentException(
                    "Phòng phải có một người chơi RED và một người chơi BLACK");
        }

        int initialTime = room.getTimeLimitSeconds() != null
                ? room.getTimeLimitSeconds()
                : 600;

        int increment = room.getIncrementSeconds() != null
                ? room.getIncrementSeconds()
                : 0;

        if (initialTime <= 0 || increment < 0) {
            throw new IllegalArgumentException(
                    "Cấu hình thời gian thi đấu không hợp lệ");
        }

        long initialTimeMs = Math.multiplyExact(
                (long) initialTime, 1000L);

        LocalDateTime now = LocalDateTime.now();

        ChessMatch match = new ChessMatch();

        match.setRoom(room);
        match.setRedUser(redUser);
        match.setBlackUser(blackUser);

        match.setMatchStatus("PLAYING");
        match.setCurrentTurn("RED");

        match.setInitialTimeSeconds(initialTime);
        match.setIncrementSeconds(increment);

        match.setRedRemainingMs(initialTimeMs);
        match.setBlackRemainingMs(initialTimeMs);

        match.setBoardState(createInitialBoard());

        match.setMoveCount(0);
        match.setStartedAt(now);
        match.setTurnStartedAt(now);
        match.setRedRatingBefore(redUser.getEloRating());
        match.setBlackRatingBefore(blackUser.getEloRating());

        ChessMatch savedMatch =
                chessMatchRepository.save(match);

        // Chuyển phòng sang trạng thái đang chơi
        room.setRoomStatus("PLAYING");
        roomRepository.save(room);

        roomRealtimeService.publishMatchUpdate(
                room.getRoomCode(),
                MatchResponse.from(savedMatch),
                "MATCH_STARTED",
                "Trận đấu đã bắt đầu."
        );
        roomRealtimeService.publishLobbyUpdate(room.getRoomCode(), "MATCH_STARTED");

        return savedMatch;
    }

    // ========================================================
        // ĐỀ NGHỊ ĐẤU LẠI
        // ========================================================

        @Transactional
        public MatchResponse requestRematch(
                String roomCode,
                Long userId) {

        if (roomCode == null || roomCode.isBlank()) {
                throw new IllegalArgumentException(
                        "Mã phòng không được để trống");
        }

        if (userId == null) {
                throw new IllegalArgumentException(
                        "Người chơi không hợp lệ");
        }

        String normalizedCode =
                roomCode.trim().toUpperCase(Locale.ROOT);

        // Khóa phòng để tránh hai người tạo trùng trận mới.
        Room room = roomRepository
                .findByRoomCodeForUpdate(normalizedCode)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Không tìm thấy phòng"));

        if (!"FINISHED".equalsIgnoreCase(room.getRoomStatus())) {
                throw new IllegalArgumentException(
                        "Phòng chưa kết thúc trận đấu");
        }

        // Lấy trận mới nhất trong phòng.
        ChessMatch previousMatch = chessMatchRepository
                .findFirstByRoom_IdOrderByIdDesc(room.getId())
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Không tìm thấy trận đấu trước đó"));

        if ("PLAYING".equalsIgnoreCase(
                previousMatch.getMatchStatus())) {

                throw new IllegalArgumentException(
                        "Trận đấu hiện tại vẫn đang diễn ra");
        }

        User redUser = previousMatch.getRedUser();
        User blackUser = previousMatch.getBlackUser();

        boolean isRed =
                redUser.getId().equals(userId);

        boolean isBlack =
                blackUser.getId().equals(userId);

        if (!isRed && !isBlack) {
                throw new IllegalArgumentException(
                        "Bạn không thuộc trận đấu này");
        }

        // Kiểm tra hai kỳ thủ vẫn còn trong phòng.
        List<RoomMember> members =
                roomMemberRepository.findByRoom_Id(room.getId());

        boolean redStillInRoom = members.stream()
                .anyMatch(member ->
                        member.getUser().getId().equals(redUser.getId())
                        && "RED".equalsIgnoreCase(member.getPlayerColor()));

        boolean blackStillInRoom = members.stream()
                .anyMatch(member ->
                        member.getUser().getId().equals(blackUser.getId())
                        && "BLACK".equalsIgnoreCase(member.getPlayerColor()));

        if (members.size() != 2
                || !redStillInRoom
                || !blackStillInRoom) {

                throw new IllegalArgumentException(
                        "Cả hai người chơi phải còn trong phòng để đấu lại");
        }

        // Ghi nhận xác nhận của người chơi hiện tại.
        if (isRed) {
                previousMatch.setRedRematchRequested(true);
        } else {
                previousMatch.setBlackRematchRequested(true);
        }

        chessMatchRepository.save(previousMatch);

        // Chưa đủ hai người đồng ý: giữ nguyên trận cũ.
        if (!previousMatch.isRedRematchRequested()
                || !previousMatch.isBlackRematchRequested()) {

                MatchResponse prevResp = MatchResponse.from(previousMatch);
                roomRealtimeService.publishMatchUpdate(
                        room.getRoomCode(),
                        prevResp,
                        "REMATCH_REQUESTED",
                        "Đối thủ đã đề nghị đấu lại."
                );
                return prevResp;
        }

        // Kiểm tra an toàn trước khi tạo trận mới.
        if (chessMatchRepository.existsByRoom_IdAndMatchStatus(
                room.getId(), "PLAYING")) {

                throw new IllegalArgumentException(
                        "Phòng đã có trận đấu đang diễn ra");
        }

        int initialTime =
                previousMatch.getInitialTimeSeconds() != null
                        ? previousMatch.getInitialTimeSeconds()
                        : 600;

        int increment =
                previousMatch.getIncrementSeconds() != null
                        ? previousMatch.getIncrementSeconds()
                        : 0;

        if (initialTime <= 0 || increment < 0) {
                throw new IllegalStateException(
                        "Thiết lập thời gian trận đấu không hợp lệ");
        }

        long initialTimeMs = Math.multiplyExact(
                (long) initialTime,
                1000L
        );

        LocalDateTime now = LocalDateTime.now();

        // Tạo bản ghi trận đấu hoàn toàn mới.
        ChessMatch newMatch = new ChessMatch();

        newMatch.setRoom(room);

        newMatch.setRedUser(redUser);
        newMatch.setBlackUser(blackUser);

        newMatch.setMatchStatus("PLAYING");
        newMatch.setCurrentTurn("RED");

        newMatch.setInitialTimeSeconds(initialTime);
        newMatch.setIncrementSeconds(increment);

        newMatch.setRedRemainingMs(initialTimeMs);
        newMatch.setBlackRemainingMs(initialTimeMs);

        newMatch.setBoardState(createInitialBoard());

        newMatch.setMoveCount(0);

        newMatch.setStartedAt(now);
        newMatch.setTurnStartedAt(now);

        newMatch.setRedRematchRequested(false);
        newMatch.setBlackRematchRequested(false);
        newMatch.setRedRatingBefore(redUser.getEloRating());
        newMatch.setBlackRatingBefore(blackUser.getEloRating());

        ChessMatch savedMatch =
                chessMatchRepository.save(newMatch);

        // Mở lại trạng thái phòng.
        room.setRoomStatus("PLAYING");
        roomRepository.save(room);

        MatchResponse response = MatchResponse.from(savedMatch);
        roomRealtimeService.publishMatchUpdate(
                room.getRoomCode(),
                response,
                "REMATCH_STARTED",
                "Trận đấu lại đã bắt đầu!"
        );
        return response;
        }

    // ========================================================
    // 2. LẤY THÔNG TIN TRẬN ĐẤU
    // ========================================================

    @Transactional(readOnly = true)
    public MatchResponse getActiveMatch(
            String roomCode,
            Long userId) {

        if (roomCode == null || roomCode.isBlank()) {
            throw new IllegalArgumentException(
                    "Mã phòng không được để trống");
        }

        if (userId == null) {
            throw new IllegalArgumentException(
                    "Người chơi không hợp lệ");
        }

        String normalizedCode =
                roomCode.trim().toUpperCase(Locale.ROOT);

        Room room = roomRepository.findByRoomCode(normalizedCode)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Không tìm thấy phòng"));

        boolean isMember =
                roomMemberRepository.existsByRoom_IdAndUser_Id(
                        room.getId(), userId);

        if (!isMember) {
            throw new IllegalArgumentException(
                    "Bạn không phải thành viên của phòng này");
        }

        ChessMatch match = chessMatchRepository
                .findFirstByRoom_IdOrderByIdDesc(room.getId())
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Phòng chưa có trận đấu"));

        return toMatchResponse(match);
    }

    // ========================================================
    // 3. XỬ LÝ NƯỚC ĐI
    // ========================================================

    @Transactional
    public MakeMoveResponse makeMove(
            String roomCode,
            Long userId,
            MakeMoveRequest request) {

        if (roomCode == null || roomCode.isBlank()) {
            throw new IllegalArgumentException(
                    "Mã phòng không được để trống");
        }

        if (userId == null) {
            throw new IllegalArgumentException(
                    "Người chơi không hợp lệ");
        }

        if (request == null
                || request.fromRow() == null
                || request.fromCol() == null
                || request.toRow() == null
                || request.toCol() == null) {

            throw new IllegalArgumentException(
                    "Thông tin nước đi không đầy đủ");
        }

        String normalizedCode =
                roomCode.trim().toUpperCase(Locale.ROOT);

        Room room = roomRepository.findByRoomCode(normalizedCode)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Không tìm thấy phòng"));

        // Khóa trận đấu để tránh hai yêu cầu cập nhật cùng lúc
        ChessMatch match = chessMatchRepository
                .findPlayingMatchForUpdate(room.getId())
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Không tìm thấy trận đấu đang diễn ra"));

        User redUser = match.getRedUser();
        User blackUser = match.getBlackUser();

        String playerColor;
        User movingUser;
        User opponentUser;

        // Xác định người chơi từ JWT userId
        if (redUser.getId().equals(userId)) {

            playerColor = "RED";
            movingUser = redUser;
            opponentUser = blackUser;

        } else if (blackUser.getId().equals(userId)) {

            playerColor = "BLACK";
            movingUser = blackUser;
            opponentUser = redUser;

        } else {
            throw new IllegalArgumentException(
                    "Bạn không thuộc trận đấu này");
        }

        // Kiểm tra lượt đi
        if (!playerColor.equalsIgnoreCase(match.getCurrentTurn())) {
            throw new IllegalArgumentException(
                    "Chưa đến lượt của bạn");
        }

        LocalDateTime now = LocalDateTime.now();

        // Lấy thời gian còn lại của người đang đi
        Long remainingBefore = "RED".equals(playerColor)
                ? match.getRedRemainingMs()
                : match.getBlackRemainingMs();

        if (remainingBefore == null || remainingBefore < 0) {
            throw new IllegalStateException(
                    "Dữ liệu đồng hồ trận đấu không hợp lệ");
        }

        // Tính thời gian đã sử dụng trong lượt
        if (match.getTurnStartedAt() == null) {
            throw new IllegalStateException(
                    "Không có thời điểm bắt đầu lượt đi");
        }

        long elapsedMs = Math.max(
                0L,
                Duration.between(
                        match.getTurnStartedAt(),
                        now
                ).toMillis()
        );

        // Người chơi hết giờ trước khi hoàn thành nước đi
        if (elapsedMs >= remainingBefore) {

            return finishByTimeout(
                    match,
                    playerColor,
                    opponentUser,
                    now
            );
        }

        // ====================================================
        // KIỂM TRA LUẬT CỜ VÀ MÔ PHỎNG NƯỚC ĐI
        // ====================================================

        String engineColor =
                "RED".equals(playerColor) ? "red" : "black";

        MoveResult result =
                xiangqiRulesService.validateAndApplyMove(
                        match.getBoardState(),
                        request.fromRow(),
                        request.fromCol(),
                        request.toRow(),
                        request.toCol(),
                        engineColor
                );

        // ====================================================
        // TÍNH ĐỒNG HỒ SAU KHI ĐI
        // ====================================================

        long remainingAfterMove =
                remainingBefore - elapsedMs;

        int incrementSeconds =
                match.getIncrementSeconds() == null
                        ? 0
                        : match.getIncrementSeconds();

        long incrementMs = Math.multiplyExact(
                (long) incrementSeconds, 1000L);

        long remainingWithIncrement =
                Math.addExact(remainingAfterMove, incrementMs);

        // ====================================================
        // TẠO LỊCH SỬ NƯỚC ĐI
        // ====================================================

        int nextMoveNumber = Math.addExact(
                match.getMoveCount() == null
                        ? 0
                        : match.getMoveCount(),
                1
        );

        Move move = new Move();

        move.setChessMatch(match);
        move.setMoveNumber(nextMoveNumber);
        move.setPlayer(movingUser);
        move.setPlayerColor(playerColor);

        move.setPieceType(result.movingPiece().type());
        move.setPieceLabel(result.movingPiece().label());

        move.setFromRow(
                request.fromRow().byteValue());

        move.setFromCol(
                request.fromCol().byteValue());

        move.setToRow(
                request.toRow().byteValue());

        move.setToCol(
                request.toCol().byteValue());

        if (result.capturedPiece() != null) {

            move.setCapturedPieceType(
                    result.capturedPiece().type());

            move.setCapturedPieceLabel(
                    result.capturedPiece().label());
        }

        // ====================================================
        // KIỂM TRA CHIẾU, CHIẾU BÍ, LẶP NƯỚC VÀ HẾT NƯỚC ĐI
        // ====================================================

        String nextColor =
                "RED".equals(playerColor) ? "black" : "red";

        GameStatus gameStatus =
                xiangqiRulesService.evaluateGame(
                        result.boardState(),
                        nextColor
                );

        String positionKey = xiangqiRulesService.computePositionKey(
                result.boardState(),
                nextColor
        );

        move.setMoveDurationMs(elapsedMs);
        move.setGivesCheck(gameStatus.isCheck());
        move.setPositionKey(positionKey);

        moveRepository.save(move);

        // Lưu snapshot trước nước đi để hỗ trợ Xin đi lại (Undo) (BAN-32, BAN-33)
        JsonNode boardBeforeMove = match.getBoardState();
        long redRemainingBefore = match.getRedRemainingMs() == null ? 0L : match.getRedRemainingMs();
        long blackRemainingBefore = match.getBlackRemainingMs() == null ? 0L : match.getBlackRemainingMs();

        // ====================================================
        // CẬP NHẬT TRẠNG THÁI TRẬN ĐẤU
        // ====================================================

        match.setBoardState(result.boardState());
        match.setMoveCount(nextMoveNumber);
        match.setLastMoveAt(now);
        // Đi nước mới đồng nghĩa tự động hủy lời cầu hòa trước đó
        match.setDrawOfferedBy(null);

        if ("RED".equals(playerColor)) {
            match.setRedRemainingMs(remainingWithIncrement);
            match.setCurrentTurn("BLACK");
        } else {
            match.setBlackRemainingMs(remainingWithIncrement);
            match.setCurrentTurn("RED");
        }

        // Bắt đầu tính thời gian cho lượt tiếp theo
        match.setTurnStartedAt(now);
        matchInteractionService.recordMoveSnapshot(
                match.getId(),
                nextMoveNumber,
                playerColor,
                boardBeforeMove,
                redRemainingBefore,
                blackRemainingBefore
        );

        String message;
        boolean matchEnded = false;

        if (!gameStatus.hasLegalMoves()) {

            match.setMatchStatus(
                    "RED".equals(playerColor)
                            ? "RED_WON"
                            : "BLACK_WON"
            );

            match.setWinnerUser(movingUser);

            match.setEndReason(
                    gameStatus.isCheck()
                            ? "CHECKMATE"
                            : "NO_LEGAL_MOVE"
            );

            match.setEndedAt(now);
            eloRatingService.applyMatchResult(match);
            finishRoom(match);
            matchDisconnectService.clearMatch(match.getId());
            matchEnded = true;

            message = gameStatus.isCheck()
                    ? "Chiếu bí! Bạn đã thắng."
                    : "Đối phương không còn nước đi hợp lệ. Bạn thắng.";

        } else if (moveRepository.countByChessMatch_IdAndPositionKey(
                match.getId(), positionKey) >= 3) {

            // Kiểm tra chiếu dai (trường chiếu): bên vừa đi chiếu liên tục trong chu kỳ lặp
            boolean perpetualCheck = isPerpetualCheck(
                    match.getId(), positionKey, playerColor
            );

            if (perpetualCheck) {
                match.setMatchStatus(
                        "RED".equals(playerColor) ? "BLACK_WON" : "RED_WON"
                );
                match.setWinnerUser(opponentUser);
                match.setEndReason("PERPETUAL_CHECK");
                message = "Phạm luật chiếu dai (lặp thế cờ 3 lần)! Đối phương được xử thắng.";
            } else {
                match.setMatchStatus("DRAW");
                match.setWinnerUser(null);
                match.setEndReason("REPETITION");
                message = "Hòa cờ do lặp thế cờ 3 lần.";
            }

            match.setEndedAt(now);
            eloRatingService.applyMatchResult(match);
            finishRoom(match);
            matchDisconnectService.clearMatch(match.getId());
            matchEnded = true;

        } else if (nextMoveNumber >= 120 && isNoCaptureMoveLimitReached(match.getId())) {

            match.setMatchStatus("DRAW");
            match.setWinnerUser(null);
            match.setEndReason("MOVE_LIMIT");
            match.setEndedAt(now);
            eloRatingService.applyMatchResult(match);
            finishRoom(match);
            matchDisconnectService.clearMatch(match.getId());
            matchEnded = true;
            message = "Hòa cờ do 60 nước liên tiếp không ăn quân.";

        } else if (gameStatus.isCheck()) {

            message = "Chiếu tướng! Nước đi thành công.";

        } else {

            message = "Nước đi thành công.";
        }

        ChessMatch savedMatch =
                chessMatchRepository.save(match);

        MatchResponse matchResponse = MatchResponse.from(savedMatch);
        roomRealtimeService.publishMatchUpdate(
                room.getRoomCode(),
                matchResponse,
                matchEnded ? "MATCH_ENDED" : "MOVE_MADE",
                message
        );

        return toMoveResponse(
                savedMatch,
                move,
                playerColor,
                gameStatus.isCheck(),
                message
        );
    }

    // ========================================================
    // 4. XỬ LÝ HẾT THỜI GIAN
    // ========================================================

    private MakeMoveResponse finishByTimeout(
            ChessMatch match,
            String playerColor,
            User opponentUser,
            LocalDateTime now) {

        String winnerStatus;

        if ("RED".equals(playerColor)) {

            match.setRedRemainingMs(0L);
            winnerStatus = "BLACK_WON";

        } else {

            match.setBlackRemainingMs(0L);
            winnerStatus = "RED_WON";
        }

        match.setMatchStatus(winnerStatus);
        match.setWinnerUser(opponentUser);
        match.setEndReason("TIMEOUT");
        match.setEndedAt(now);
        match.setDrawOfferedBy(null);

        eloRatingService.applyMatchResult(match);
        finishRoom(match);
        matchDisconnectService.clearMatch(match.getId());

        ChessMatch savedMatch =
                chessMatchRepository.save(match);

        roomRealtimeService.publishMatchUpdate(
                match.getRoom().getRoomCode(),
                MatchResponse.from(savedMatch),
                "MATCH_ENDED",
                "Hết thời gian. Đối thủ đã thắng."
        );

        return toMoveResponse(
                savedMatch,
                null,
                playerColor,
                false,
                "Hết thời gian. Đối thủ đã thắng."
        );
    }

    // ========================================================
    // XỬ LÝ TIMEOUT TỰ ĐỘNG
    // ========================================================

    @Transactional
    public void processTimeoutIfExpired(Long roomId) {

        if (roomId == null) {
            return;
        }

        // Khóa trận đấu để tránh xung đột với API đi quân
        ChessMatch match = chessMatchRepository
                .findPlayingMatchForUpdate(roomId)
                .orElse(null);

        if (match == null) {
            return;
        }

        LocalDateTime now = LocalDateTime.now();

        // Thời gian đã trôi qua kể từ khi lượt hiện tại bắt đầu
        long elapsedMs = Math.max(
                0L,
                Duration.between(
                        match.getTurnStartedAt(),
                        now
                ).toMillis()
        );

        String currentTurn = match.getCurrentTurn();

        Long remainingMs;

        if ("RED".equalsIgnoreCase(currentTurn)) {
            remainingMs = match.getRedRemainingMs();
        } else if ("BLACK".equalsIgnoreCase(currentTurn)) {
            remainingMs = match.getBlackRemainingMs();
        } else {
            return;
        }

        // Người chơi vẫn còn tổng thời gian
        if (remainingMs == null || elapsedMs < remainingMs) {
            // Kiểm tra đồng hồ đếm ngược 15 giây mỗi lượt -> tự động chuyển lượt (BAN-29, BAN-30)
            if (remainingMs != null && elapsedMs >= MatchInteractionService.TURN_LIMIT_MS) {
                long updatedRemaining = Math.max(0L, remainingMs - elapsedMs);
                if ("RED".equalsIgnoreCase(currentTurn)) {
                    match.setRedRemainingMs(updatedRemaining);
                } else {
                    match.setBlackRemainingMs(updatedRemaining);
                }

                int consecutivePasses = matchInteractionService.incrementConsecutivePass(
                        match.getId(), currentTurn
                );

                if (consecutivePasses >= MatchInteractionService.MAX_CONSECUTIVE_TURN_PASSES) {
                    if ("RED".equalsIgnoreCase(currentTurn)) {
                        match.setWinnerUser(match.getBlackUser());
                        match.setMatchStatus("BLACK_WON");
                    } else {
                        match.setWinnerUser(match.getRedUser());
                        match.setMatchStatus("RED_WON");
                    }
                    match.setEndReason("TIMEOUT");
                    match.setEndedAt(now);
                    match.setDrawOfferedBy(null);
                    eloRatingService.applyMatchResult(match);
                    ChessMatch savedForfeit = chessMatchRepository.save(match);
                    finishRoom(savedForfeit);
                    matchDisconnectService.clearMatch(savedForfeit.getId());
                    roomRealtimeService.publishMatchUpdate(
                            savedForfeit.getRoom().getRoomCode(),
                            toMatchResponse(savedForfeit),
                            "MATCH_ENDED",
                            ("RED".equalsIgnoreCase(currentTurn) ? "Quân Đỏ" : "Quân Đen")
                                    + " bỏ lượt 3 lần liên tiếp và bị xử thua."
                    );
                    return;
                }

                String nextTurn = "RED".equalsIgnoreCase(currentTurn) ? "BLACK" : "RED";
                match.setCurrentTurn(nextTurn);
                match.setTurnStartedAt(now);
                match.setDrawOfferedBy(null);
                ChessMatch savedPass = chessMatchRepository.save(match);
                roomRealtimeService.publishMatchUpdate(
                        savedPass.getRoom().getRoomCode(),
                        toMatchResponse(savedPass),
                        "TURN_PASSED",
                        ("RED".equalsIgnoreCase(currentTurn) ? "Quân Đỏ" : "Quân Đen")
                                + " quá 15 giây không đi — tự động chuyển lượt!"
                );
            }
            return;
        }

        // RED hết giờ -> BLACK thắng
        if ("RED".equalsIgnoreCase(currentTurn)) {

            match.setRedRemainingMs(0L);
            match.setWinnerUser(match.getBlackUser());
            match.setMatchStatus("BLACK_WON");

        }
        // BLACK hết giờ -> RED thắng
        else {

            match.setBlackRemainingMs(0L);
            match.setWinnerUser(match.getRedUser());
            match.setMatchStatus("RED_WON");
        }

        match.setEndReason("TIMEOUT");
        match.setEndedAt(now);
        match.setDrawOfferedBy(null);

        eloRatingService.applyMatchResult(match);
        ChessMatch savedMatch = chessMatchRepository.save(match);

        // Kết thúc phòng đấu
        finishRoom(savedMatch);
        matchDisconnectService.clearMatch(savedMatch.getId());

        roomRealtimeService.publishMatchUpdate(
                savedMatch.getRoom().getRoomCode(),
                MatchResponse.from(savedMatch),
                "MATCH_ENDED",
                "Trận đấu kết thúc do hết thời gian."
        );
}

    // ========================================================
    // ĐẦU HÀNG
    // ========================================================

    @Transactional
    public MatchResponse resign(String roomCode, Long userId) {
        Room room = findRoomByCode(roomCode);
        ChessMatch match = chessMatchRepository
                .findPlayingMatchForUpdate(room.getId())
                .orElseThrow(() ->
                        new IllegalArgumentException("Không tìm thấy trận đấu đang diễn ra"));

        String playerColor = resolvePlayerColor(match, userId);
        User opponent = "RED".equals(playerColor) ? match.getBlackUser() : match.getRedUser();

        match.setMatchStatus("RED".equals(playerColor) ? "BLACK_WON" : "RED_WON");
        match.setWinnerUser(opponent);
        match.setEndReason("RESIGNATION");
        match.setDrawOfferedBy(null);
        match.setEndedAt(LocalDateTime.now());

        eloRatingService.applyMatchResult(match);
        ChessMatch saved = chessMatchRepository.save(match);
        finishRoom(saved);
        matchDisconnectService.clearMatch(saved.getId());

        MatchResponse response = MatchResponse.from(saved);
        roomRealtimeService.publishMatchUpdate(
                room.getRoomCode(),
                response,
                "MATCH_ENDED",
                ("RED".equals(playerColor) ? "Quân Đỏ" : "Quân Đen") + " đã đầu hàng."
        );
        return response;
    }

    // ========================================================
    // CẦU HÒA / PHẢN HỒI CẦU HÒA
    // ========================================================

    @Transactional
    public MatchResponse offerDraw(String roomCode, Long userId) {
        Room room = findRoomByCode(roomCode);
        ChessMatch match = chessMatchRepository
                .findPlayingMatchForUpdate(room.getId())
                .orElseThrow(() ->
                        new IllegalArgumentException("Không tìm thấy trận đấu đang diễn ra"));

        String playerColor = resolvePlayerColor(match, userId);

        if (playerColor.equalsIgnoreCase(match.getDrawOfferedBy())) {
            throw new IllegalArgumentException("Bạn đã gửi lời cầu hòa trước đó");
        }

        // Nếu đối thủ đã đề nghị hòa rồi thì coi như chấp nhận hòa luôn
        if (match.getDrawOfferedBy() != null) {
            return respondDraw(roomCode, userId, true);
        }

        match.setDrawOfferedBy(playerColor);
        ChessMatch saved = chessMatchRepository.save(match);

        MatchResponse response = MatchResponse.from(saved);
        roomRealtimeService.publishMatchUpdate(
                room.getRoomCode(),
                response,
                "DRAW_OFFERED",
                ("RED".equals(playerColor) ? "Quân Đỏ" : "Quân Đen") + " đề nghị hòa cờ."
        );
        return response;
    }

    @Transactional
    public MatchResponse respondDraw(String roomCode, Long userId, boolean accept) {
        Room room = findRoomByCode(roomCode);
        ChessMatch match = chessMatchRepository
                .findPlayingMatchForUpdate(room.getId())
                .orElseThrow(() ->
                        new IllegalArgumentException("Không tìm thấy trận đấu đang diễn ra"));

        String playerColor = resolvePlayerColor(match, userId);
        String offeredBy = match.getDrawOfferedBy();

        if (offeredBy == null) {
            throw new IllegalArgumentException("Hiện không có lời đề nghị hòa nào");
        }

        if (playerColor.equalsIgnoreCase(offeredBy)) {
            if (!accept) {
                // Người đề nghị có thể tự rút lại lời cầu hòa
                match.setDrawOfferedBy(null);
                ChessMatch saved = chessMatchRepository.save(match);
                MatchResponse resp = MatchResponse.from(saved);
                roomRealtimeService.publishMatchUpdate(
                        room.getRoomCode(),
                        resp,
                        "DRAW_CANCELLED",
                        "Đã hủy đề nghị hòa cờ."
                );
                return resp;
            }
            throw new IllegalArgumentException("Bạn không thể tự chấp nhận lời cầu hòa của mình");
        }

        if (!accept) {
            match.setDrawOfferedBy(null);
            ChessMatch saved = chessMatchRepository.save(match);
            MatchResponse resp = MatchResponse.from(saved);
            roomRealtimeService.publishMatchUpdate(
                    room.getRoomCode(),
                    resp,
                    "DRAW_DECLINED",
                    "Đối thủ đã từ chối lời đề nghị hòa."
            );
            return resp;
        }

        match.setMatchStatus("DRAW");
        match.setWinnerUser(null);
        match.setEndReason("DRAW_AGREEMENT");
        match.setDrawOfferedBy(null);
        match.setEndedAt(LocalDateTime.now());

        eloRatingService.applyMatchResult(match);
        ChessMatch saved = chessMatchRepository.save(match);
        finishRoom(saved);
        matchDisconnectService.clearMatch(saved.getId());

        MatchResponse response = toMatchResponse(saved);
        roomRealtimeService.publishMatchUpdate(
                room.getRoomCode(),
                response,
                "MATCH_ENDED",
                "Hai bên đã thỏa thuận hòa cờ."
        );
        return response;
    }

    // ========================================================
    // XIN ĐI LẠI (UNDO) TRONG TRẬN PvP (BAN-32, BAN-33, BAN-35)
    // ========================================================

    @Transactional
    public MatchResponse offerUndo(String roomCode, Long userId) {
        Room room = findRoomByCode(roomCode);
        ChessMatch match = chessMatchRepository
                .findPlayingMatchForUpdate(room.getId())
                .orElseThrow(() ->
                        new IllegalArgumentException("Không tìm thấy trận đấu đang diễn ra"));

        String playerColor = resolvePlayerColor(match, userId);

        int moveCount = match.getMoveCount() == null ? 0 : match.getMoveCount();
        if (moveCount <= 0) {
            throw new IllegalArgumentException("Chưa có nước đi nào để xin đi lại");
        }

        // Chỉ cho phép xin đi lại nước vừa đánh khi đối thủ chưa đi nước tiếp theo
        if (playerColor.equalsIgnoreCase(match.getCurrentTurn())) {
            throw new IllegalArgumentException(
                    "Chỉ có thể xin đi lại nước bạn vừa đánh khi đối thủ chưa đi nước tiếp theo"
            );
        }

        MatchInteractionService.LastMoveSnapshot snapshot =
                matchInteractionService.getLastMoveSnapshot(match.getId());
        if (snapshot == null
                || snapshot.moveNumber() != moveCount
                || !playerColor.equalsIgnoreCase(snapshot.movedByColor())) {
            throw new IllegalArgumentException("Không có nước đi gần nhất hợp lệ để xin đi lại");
        }

        if (playerColor.equalsIgnoreCase(matchInteractionService.getUndoOfferedBy(match.getId()))) {
            throw new IllegalArgumentException("Bạn đã gửi yêu cầu xin đi lại trước đó");
        }

        matchInteractionService.setUndoOfferedBy(match.getId(), playerColor);
        MatchResponse response = toMatchResponse(match);
        roomRealtimeService.publishMatchUpdate(
                room.getRoomCode(),
                response,
                "UNDO_OFFERED",
                ("RED".equals(playerColor) ? "Quân Đỏ" : "Quân Đen") + " xin đi lại nước vừa đánh."
        );
        return response;
    }

    @Transactional
    public MatchResponse respondUndo(String roomCode, Long userId, boolean accept) {
        Room room = findRoomByCode(roomCode);
        ChessMatch match = chessMatchRepository
                .findPlayingMatchForUpdate(room.getId())
                .orElseThrow(() ->
                        new IllegalArgumentException("Không tìm thấy trận đấu đang diễn ra"));

        String playerColor = resolvePlayerColor(match, userId);
        String offeredBy = matchInteractionService.getUndoOfferedBy(match.getId());

        if (offeredBy == null) {
            throw new IllegalArgumentException("Hiện không có yêu cầu xin đi lại nào");
        }

        if (playerColor.equalsIgnoreCase(offeredBy)) {
            if (!accept) {
                matchInteractionService.setUndoOfferedBy(match.getId(), null);
                MatchResponse resp = toMatchResponse(match);
                roomRealtimeService.publishMatchUpdate(
                        room.getRoomCode(),
                        resp,
                        "UNDO_CANCELLED",
                        "Đã hủy yêu cầu xin đi lại."
                );
                return resp;
            }
            throw new IllegalArgumentException("Bạn không thể tự duyệt yêu cầu xin đi lại của mình");
        }

        if (!accept) {
            matchInteractionService.setUndoOfferedBy(match.getId(), null);
            MatchResponse resp = toMatchResponse(match);
            roomRealtimeService.publishMatchUpdate(
                    room.getRoomCode(),
                    resp,
                    "UNDO_DECLINED",
                    "Đối thủ đã từ chối yêu cầu xin đi lại."
            );
            return resp;
        }

        MatchInteractionService.LastMoveSnapshot snapshot =
                matchInteractionService.getLastMoveSnapshot(match.getId());
        int currentMoveCount = match.getMoveCount() == null ? 0 : match.getMoveCount();
        if (snapshot == null || snapshot.moveNumber() != currentMoveCount) {
            matchInteractionService.setUndoOfferedBy(match.getId(), null);
            throw new IllegalArgumentException("Không thể khôi phục bàn cờ vì nước đi đã thay đổi");
        }

        // Xóa nước đi gần nhất khỏi bảng moves
        moveRepository.findByChessMatch_IdAndMoveNumber(match.getId(), currentMoveCount)
                .ifPresent(moveRepository::delete);

        // Khôi phục trạng thái bàn cờ & lượt đi
        match.setBoardState(snapshot.boardBeforeMove());
        match.setMoveCount(Math.max(0, currentMoveCount - 1));
        match.setCurrentTurn(snapshot.movedByColor());
        match.setRedRemainingMs(snapshot.redRemainingBeforeMs());
        match.setBlackRemainingMs(snapshot.blackRemainingBeforeMs());
        match.setTurnStartedAt(LocalDateTime.now());
        match.setDrawOfferedBy(null);

        ChessMatch saved = chessMatchRepository.save(match);
        matchInteractionService.setUndoOfferedBy(saved.getId(), null);
        matchInteractionService.clearLastMoveSnapshot(saved.getId());

        MatchResponse response = toMatchResponse(saved);
        roomRealtimeService.publishMatchUpdate(
                room.getRoomCode(),
                response,
                "UNDO_ACCEPTED",
                "Đối thủ đã đồng ý cho đi lại nước vừa đánh!"
        );
        return response;
    }

    // ========================================================
    // HỦY TRẬN (CHỈ KHI CHƯA QUÁ 2 NƯỚC ĐI)
    // ========================================================

    @Transactional
    public MatchResponse abortMatch(String roomCode, Long userId) {
        Room room = findRoomByCode(roomCode);
        ChessMatch match = chessMatchRepository
                .findPlayingMatchForUpdate(room.getId())
                .orElseThrow(() ->
                        new IllegalArgumentException("Không tìm thấy trận đấu đang diễn ra"));

        resolvePlayerColor(match, userId);

        int moveCount = match.getMoveCount() == null ? 0 : match.getMoveCount();
        if (moveCount > 2) {
            throw new IllegalArgumentException(
                    "Chỉ có thể hủy trận trong 2 nước đi đầu tiên. Hãy dùng chức năng đầu hàng hoặc cầu hòa."
            );
        }

        match.setMatchStatus("ABORTED");
        match.setWinnerUser(null);
        match.setEndReason("ABORTED");
        match.setDrawOfferedBy(null);
        match.setEndedAt(LocalDateTime.now());

        ChessMatch saved = chessMatchRepository.save(match);
        finishRoom(saved);
        matchDisconnectService.clearMatch(saved.getId());

        MatchResponse response = MatchResponse.from(saved);
        roomRealtimeService.publishMatchUpdate(
                room.getRoomCode(),
                response,
                "MATCH_ENDED",
                "Trận đấu đã bị hủy (không tính điểm ELO)."
        );
        return response;
    }

    // ========================================================
    // XỬ THUA DO MẤT KẾT NỐI QUÁ THỜI GIAN CHỜ
    // ========================================================

    @Transactional
    public void finishByDisconnect(Long roomId, Long disconnectedUserId) {
        if (roomId == null || disconnectedUserId == null) {
            return;
        }

        ChessMatch match = chessMatchRepository
                .findPlayingMatchForUpdate(roomId)
                .orElse(null);

        if (match == null) {
            return;
        }

        boolean redDisconnected = match.getRedUser().getId().equals(disconnectedUserId);
        boolean blackDisconnected = match.getBlackUser().getId().equals(disconnectedUserId);
        if (!redDisconnected && !blackDisconnected) {
            return;
        }

        if (redDisconnected) {
            match.setMatchStatus("BLACK_WON");
            match.setWinnerUser(match.getBlackUser());
        } else {
            match.setMatchStatus("RED_WON");
            match.setWinnerUser(match.getRedUser());
        }

        match.setEndReason("DISCONNECT");
        match.setDrawOfferedBy(null);
        match.setEndedAt(LocalDateTime.now());

        eloRatingService.applyMatchResult(match);
        ChessMatch saved = chessMatchRepository.save(match);
        finishRoom(saved);
        matchDisconnectService.clearMatch(saved.getId());

        roomRealtimeService.publishMatchUpdate(
                saved.getRoom().getRoomCode(),
                MatchResponse.from(saved),
                "MATCH_ENDED",
                (redDisconnected ? "Quân Đỏ" : "Quân Đen") + " mất kết nối quá lâu và bị xử thua."
        );
    }

    // ========================================================
    // XEM TRẬN ĐẤU TRỰC TIẾP (SPECTATOR)
    // ========================================================

    @Transactional(readOnly = true)
    public MatchResponse getSpectateMatch(String roomCode) {
        Room room = findRoomByCode(roomCode);

        if (!"PUBLIC".equalsIgnoreCase(room.getVisibility())
                && room.getPasswordHash() != null
                && !room.getPasswordHash().isBlank()) {
            throw new IllegalArgumentException("Phòng riêng tư có mật khẩu không cho phép xem trực tiếp");
        }

        ChessMatch match = chessMatchRepository
                .findFirstByRoom_IdOrderByIdDesc(room.getId())
                .orElseThrow(() ->
                        new IllegalArgumentException("Phòng chưa có trận đấu nào để xem"));

        return toMatchResponse(match);
    }

    // ========================================================
    // LỊCH SỬ TRẬN ĐẤU VÀ XEM LẠI VÁN CỜ
    // ========================================================

    @Transactional(readOnly = true)
    public List<MatchResponse> getMatchHistory(Long userId, int limit) {
        int safeLimit = Math.max(1, Math.min(limit, 100));
        return chessMatchRepository
                .findHistoryByUserId(userId, PageRequest.of(0, safeLimit))
                .stream()
                .map(MatchResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public MatchResponse getMatchDetail(Long matchId) {
        ChessMatch match = chessMatchRepository
                .findByIdWithDetails(matchId)
                .orElseThrow(() ->
                        new IllegalArgumentException("Không tìm thấy trận đấu"));
        return MatchResponse.from(match);
    }

    @Transactional(readOnly = true)
    public List<MoveResponse> getMatchMoves(Long matchId) {
        if (!chessMatchRepository.existsById(matchId)) {
            throw new IllegalArgumentException("Không tìm thấy trận đấu");
        }
        return moveRepository
                .findByChessMatch_IdOrderByMoveNumberAsc(matchId)
                .stream()
                .map(MoveResponse::from)
                .toList();
    }

    private Room findRoomByCode(String roomCode) {
        if (roomCode == null || roomCode.isBlank()) {
            throw new IllegalArgumentException("Mã phòng không được để trống");
        }
        String normalizedCode = roomCode.trim().toUpperCase(Locale.ROOT);
        return roomRepository.findByRoomCode(normalizedCode)
                .orElseThrow(() ->
                        new IllegalArgumentException("Không tìm thấy phòng"));
    }

    private String resolvePlayerColor(ChessMatch match, Long userId) {
        if (userId == null) {
            throw new IllegalArgumentException("Người chơi không hợp lệ");
        }
        if (match.getRedUser().getId().equals(userId)) {
            return "RED";
        }
        if (match.getBlackUser().getId().equals(userId)) {
            return "BLACK";
        }
        throw new IllegalArgumentException("Bạn không thuộc trận đấu này");
    }

    private boolean isPerpetualCheck(Long matchId, String positionKey, String playerColor) {
        List<Move> moves = moveRepository.findByChessMatch_IdOrderByMoveNumberAsc(matchId);
        int firstIdx = -1;
        for (int i = 0; i < moves.size(); i++) {
            if (positionKey.equals(moves.get(i).getPositionKey())) {
                firstIdx = i;
                break;
            }
        }
        if (firstIdx < 0) {
            return false;
        }
        int ownMoveCount = 0;
        for (int i = firstIdx; i < moves.size(); i++) {
            Move m = moves.get(i);
            if (playerColor.equalsIgnoreCase(m.getPlayerColor())) {
                ownMoveCount++;
                if (!m.isGivesCheck()) {
                    return false;
                }
            }
        }
        return ownMoveCount >= 2;
    }

    private boolean isNoCaptureMoveLimitReached(Long matchId) {
        List<Move> recent = moveRepository.findTop120ByChessMatch_IdOrderByMoveNumberDesc(matchId);
        if (recent.size() < 120) {
            return false;
        }
        for (Move m : recent) {
            if (m.getCapturedPieceType() != null && !m.getCapturedPieceType().isBlank()) {
                return false;
            }
        }
        return true;
    }

    // ========================================================
    // 5. CHUYỂN PHÒNG SANG TRẠNG THÁI KẾT THÚC
    // ========================================================

    private void finishRoom(ChessMatch match) {

        Room room = match.getRoom();

        room.setRoomStatus("FINISHED");

        roomRepository.save(room);
        matchInteractionService.clearMatch(match.getId());
    }

    // ========================================================
    // 6. TẠO RESPONSE SAU NƯỚC ĐI
    // ========================================================

    private MakeMoveResponse toMoveResponse(
            ChessMatch match,
            Move move,
            String playerColor,
            boolean check,
            String message) {

        if (move == null) {

            return new MakeMoveResponse(
                    MatchResponse.from(match),
                    null,
                    playerColor,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    check,
                    message
            );
        }

        return new MakeMoveResponse(
                MatchResponse.from(match),
                move.getMoveNumber(),
                move.getPlayerColor(),
                move.getFromRow().intValue(),
                move.getFromCol().intValue(),
                move.getToRow().intValue(),
                move.getToCol().intValue(),
                move.getPieceType(),
                move.getPieceLabel(),
                move.getCapturedPieceType(),
                move.getCapturedPieceLabel(),
                move.getMoveDurationMs(),
                check,
                message
        );
    }

    // ========================================================
    // 7. TẠO BÀN CỜ BAN ĐẦU GIỐNG FRONTEND
    // ========================================================

    private JsonNode createInitialBoard() {

        ArrayNode board = objectMapper.createArrayNode();

        // Bàn cờ gồm 10 hàng, mỗi hàng 9 cột
        for (int row = 0; row < 10; row++) {

            ArrayNode boardRow =
                    objectMapper.createArrayNode();

            for (int col = 0; col < 9; col++) {
                boardRow.addNull();
            }

            board.add(boardRow);
        }

        String[] types = {
            "rook", "horse", "elephant", "advisor", "general",
            "advisor", "elephant", "horse", "rook"
        };

        String[] redLabels = {
            "俥", "傌", "相", "仕", "帥",
            "仕", "相", "傌", "俥"
        };

        String[] blackLabels = {
            "車", "馬", "象", "士", "將",
            "士", "象", "馬", "車"
        };

        // Quân Đen
        for (int col = 0; col < 9; col++) {

            setPiece(
                    board,
                    0,
                    col,
                    types[col],
                    "black",
                    blackLabels[col],
                    "black-" + types[col] + "-" + col
            );
        }

        // Quân Đỏ
        for (int col = 0; col < 9; col++) {

            setPiece(
                    board,
                    9,
                    col,
                    types[col],
                    "red",
                    redLabels[col],
                    "red-" + types[col] + "-" + col
            );
        }

        // Pháo
        for (int col : new int[]{1, 7}) {

            setPiece(
                    board, 2, col,
                    "cannon", "black", "砲",
                    "black-cannon-" + col
            );

            setPiece(
                    board, 7, col,
                    "cannon", "red", "炮",
                    "red-cannon-" + col
            );
        }

        // Tốt
        for (int col : new int[]{0, 2, 4, 6, 8}) {

            setPiece(
                    board, 3, col,
                    "soldier", "black", "卒",
                    "black-soldier-" + col
            );

            setPiece(
                    board, 6, col,
                    "soldier", "red", "兵",
                    "red-soldier-" + col
            );
        }

        return board;
    }

    private void setPiece(
            ArrayNode board,
            int row,
            int col,
            String type,
            String color,
            String label,
            String id) {

        ObjectNode piece = objectMapper.createObjectNode();

        piece.put("id", id);
        piece.put("type", type);
        piece.put("color", color);
        piece.put("label", label);

        ((ArrayNode) board.get(row)).set(col, piece);
    }
}
