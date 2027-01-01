
package com.kydaotranhhung.backend.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import com.kydaotranhhung.backend.service.XiangqiRulesService.GameStatus;

class XiangqiRulesServiceTest {

    private XiangqiRulesService rulesService;
    private ObjectMapper objectMapper;

    @BeforeEach
    void setUp() {
        objectMapper = new ObjectMapper();
        rulesService = new XiangqiRulesService(objectMapper);
    }

    // Tạo bàn cờ trống 10x9
    private ArrayNode createEmptyBoard() {

        ArrayNode board = objectMapper.createArrayNode();

        for (int row = 0; row < 10; row++) {
            ArrayNode boardRow = objectMapper.createArrayNode();

            for (int col = 0; col < 9; col++) {
                boardRow.addNull();
            }

            board.add(boardRow);
        }

        return board;
    }

    // Đặt quân cờ lên bàn cờ
    private void putPiece(
            ArrayNode board,
            int row,
            int col,
            String id,
            String type,
            String color,
            String label) {

        ObjectNode piece = objectMapper.createObjectNode();

        piece.put("id", id);
        piece.put("type", type);
        piece.put("color", color);
        piece.put("label", label);

        ((ArrayNode) board.get(row)).set(col, piece);
    }

    // Tạo bàn cờ có hai Tướng
    private ArrayNode createBaseBoard() {

        ArrayNode board = createEmptyBoard();

        putPiece(
                board, 0, 4,
                "black-general-4",
                "general", "black", "將"
        );

        putPiece(
                board, 9, 4,
                "red-general-4",
                "general", "red", "帥"
        );

        return board;
    }

    // ==================================================
    // TEST 1: KIỂM TRA CHIẾU TƯỚNG
    // ==================================================

    @Test
    void shouldDetectCheckFromBlackRook() {

        ArrayNode board = createBaseBoard();

        // Xe Đen ở ngay trên Tướng Đỏ
        putPiece(
                board, 8, 4,
                "black-rook-1",
                "rook", "black", "車"
        );

        GameStatus status =
                rulesService.evaluateGame(board, "red");

        assertTrue(
                status.isCheck(),
                "Tướng Đỏ phải bị chiếu bởi Xe Đen"
        );

        assertTrue(
                status.hasLegalMoves(),
                "Tướng Đỏ vẫn còn nước thoát chiếu"
        );
    }

    // ==================================================
    // TEST 2: KIỂM TRA CHIẾU BÍ
    // ==================================================

    @Test
    void shouldDetectCheckmate() {

        ArrayNode board = createBaseBoard();

        // Xe Đen chiếu Tướng từ phía trên
        putPiece(
                board, 8, 4,
                "black-rook-center",
                "rook", "black", "車"
        );

        // Hai Xe kiểm soát đường thoát trái và phải
        putPiece(
                board, 9, 3,
                "black-rook-left",
                "rook", "black", "車"
        );

        putPiece(
                board, 9, 5,
                "black-rook-right",
                "rook", "black", "車"
        );

        GameStatus status =
                rulesService.evaluateGame(board, "red");

        assertTrue(
                status.isCheck(),
                "Tướng Đỏ đang bị chiếu"
        );

        assertFalse(
                status.hasLegalMoves(),
                "Tướng Đỏ không còn nước đi hợp lệ"
        );
    }

    // ==================================================
    // TEST 3: KHÔNG ĐƯỢC TỰ ĐỂ HAI TƯỚNG ĐỐI MẶT
    // ==================================================

    @Test
    void shouldRejectMoveThatExposesFacingGenerals() {

        ArrayNode board = createBaseBoard();

        // Xe Đỏ đang chắn giữa hai Tướng
        putPiece(
                board, 5, 4,
                "red-rook-1",
                "rook", "red", "俥"
        );

        // Cho Xe di chuyển ngang, làm hai Tướng đối mặt
        assertThrows(
                IllegalArgumentException.class,
                () -> rulesService.validateAndApplyMove(
                        board,
                        5, 4,
                        5, 3,
                        "red"
                ),
                "Backend phải từ chối nước đi khiến hai Tướng đối mặt"
        );
    }
}
