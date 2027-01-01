
package com.kydaotranhhung.backend.service;

import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Service;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ArrayNode;

@Service
public class XiangqiRulesService {

    private final ObjectMapper objectMapper;

    public XiangqiRulesService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    // Cấu trúc quân cờ trong Backend
    private record Piece(
            String id,
            String type,
            String color,
            String label) {}

    private record Position(int row, int col) {}

    // Kết quả sau khi kiểm tra và thực hiện nước đi
    public record PieceInfo(
            String id,
            String type,
            String color,
            String label) {}

    public record MoveResult(
            JsonNode boardState,
            PieceInfo movingPiece,
            PieceInfo capturedPiece) {}

    // Kết quả kiểm tra trạng thái ván cờ
    public record GameStatus(
            boolean isCheck,
            boolean hasLegalMoves) {}

    private static final int[][] ROOK_DIRECTIONS = {
        {-1, 0}, {1, 0}, {0, -1}, {0, 1}
    };

    private static final int[][] DIAGONAL_DIRECTIONS = {
        {-1, -1}, {-1, 1}, {1, -1}, {1, 1}
    };

    // ========================================================
    // 1. KIỂM TRA TỌA ĐỘ
    // ========================================================

    private boolean isInsideBoard(int row, int col) {
        return row >= 0 && row < 10
                && col >= 0 && col < 9;
    }

    private boolean isInsidePalace(
            int row,
            int col,
            String color) {

        if (col < 3 || col > 5) {
            return false;
        }

        if ("red".equals(color)) {
            return row >= 7 && row <= 9;
        }

        if ("black".equals(color)) {
            return row >= 0 && row <= 2;
        }

        return false;
    }

    private String normalizeColor(String color) {
        if (color == null) {
            throw new IllegalArgumentException(
                    "Màu quân không hợp lệ");
        }

        String normalized = color.trim().toLowerCase();

        if (!normalized.equals("red")
                && !normalized.equals("black")) {
            throw new IllegalArgumentException(
                    "Màu quân phải là RED hoặc BLACK");
        }

        return normalized;
    }

    // ========================================================
    // 2. ĐỌC JSON BÀN CỜ
    // ========================================================

    private Piece[][] parseBoard(JsonNode boardState) {

        if (boardState == null
                || !boardState.isArray()
                || boardState.size() != 10) {

            throw new IllegalArgumentException(
                    "Bàn cờ phải có đúng 10 hàng");
        }

        Piece[][] board = new Piece[10][9];

        for (int row = 0; row < 10; row++) {

            JsonNode boardRow = boardState.get(row);

            if (boardRow == null
                    || !boardRow.isArray()
                    || boardRow.size() != 9) {

                throw new IllegalArgumentException(
                        "Mỗi hàng của bàn cờ phải có 9 cột");
            }

            for (int col = 0; col < 9; col++) {

                JsonNode pieceNode = boardRow.get(col);

                if (pieceNode == null || pieceNode.isNull()) {
                    continue;
                }

                if (!pieceNode.isObject()) {
                    throw new IllegalArgumentException(
                            "Dữ liệu quân cờ không hợp lệ");
                }

                String id = readPieceField(pieceNode, "id");
                String type = readPieceField(pieceNode, "type");
                String color = normalizeColor(
                        readPieceField(pieceNode, "color"));
                String label = readPieceField(pieceNode, "label");

                board[row][col] = new Piece(
                        id, type, color, label);
            }
        }

        return board;
    }


    private String readPieceField(
            JsonNode pieceNode,
            String fieldName) {

        JsonNode value = pieceNode.get(fieldName);

        if (value == null
                || value.isNull()
                || value.asString().isBlank()) {

            throw new IllegalArgumentException(
                    "Thiếu thông tin quân cờ: " + fieldName);
        }

        return value.asString();
    }


    private PieceInfo toPieceInfo(Piece piece) {

        if (piece == null) {
            return null;
        }

        return new PieceInfo(
                piece.id(),
                piece.type(),
                piece.color(),
                piece.label()
        );
    }

    // ========================================================
    // 3. KIỂM TRA Ô ĐÍCH
    // ========================================================

    private boolean canLand(
            Piece[][] board,
            Piece piece,
            int row,
            int col) {

        if (!isInsideBoard(row, col)) {
            return false;
        }

        Piece target = board[row][col];

        if (target == null) {
            return true;
        }

        if (target.color().equals(piece.color())) {
            return false;
        }

        // Không cho phép ăn trực tiếp Tướng
        return !"general".equals(target.type());
    }

    // ========================================================
    // 4. QUÂN XE
    // ========================================================

    private List<Position> getRookMoves(
            Piece[][] board,
            int row,
            int col,
            Piece piece) {

        List<Position> moves = new ArrayList<>();

        for (int[] direction : ROOK_DIRECTIONS) {

            int targetRow = row + direction[0];
            int targetCol = col + direction[1];

            while (isInsideBoard(targetRow, targetCol)) {

                Piece target = board[targetRow][targetCol];

                if (target == null) {
                    moves.add(new Position(targetRow, targetCol));
                } else {

                    if (canLand(
                            board, piece, targetRow, targetCol)) {

                        moves.add(
                                new Position(targetRow, targetCol));
                    }

                    break;
                }

                targetRow += direction[0];
                targetCol += direction[1];
            }
        }

        return moves;
    }

    // ========================================================
    // 5. QUÂN MÃ
    // ========================================================

    private List<Position> getHorseMoves(
            Piece[][] board,
            int row,
            int col,
            Piece piece) {

        List<Position> moves = new ArrayList<>();

        int[][] directions = {
            {-2, -1}, {-2, 1},
            {2, -1}, {2, 1},
            {-1, -2}, {1, -2},
            {-1, 2}, {1, 2}
        };

        for (int[] direction : directions) {

            int dRow = direction[0];
            int dCol = direction[1];

            int targetRow = row + dRow;
            int targetCol = col + dCol;

            if (!isInsideBoard(targetRow, targetCol)) {
                continue;
            }

            int legRow;
            int legCol;

            if (Math.abs(dRow) == 2) {
                legRow = row + dRow / 2;
                legCol = col;
            } else {
                legRow = row;
                legCol = col + dCol / 2;
            }

            if (board[legRow][legCol] != null) {
                continue;
            }

            if (canLand(board, piece, targetRow, targetCol)) {
                moves.add(new Position(targetRow, targetCol));
            }
        }

        return moves;
    }

    // ========================================================
    // 6. QUÂN PHÁO
    // ========================================================

    private List<Position> getCannonMoves(
            Piece[][] board,
            int row,
            int col,
            Piece piece) {

        List<Position> moves = new ArrayList<>();

        for (int[] direction : ROOK_DIRECTIONS) {

            int targetRow = row + direction[0];
            int targetCol = col + direction[1];

            boolean hasScreen = false;

            while (isInsideBoard(targetRow, targetCol)) {

                Piece target = board[targetRow][targetCol];

                if (!hasScreen) {

                    if (target == null) {
                        moves.add(
                                new Position(targetRow, targetCol));
                    } else {
                        hasScreen = true;
                    }

                } else {

                    if (target != null) {

                        if (canLand(
                                board, piece, targetRow, targetCol)) {

                            moves.add(
                                    new Position(targetRow, targetCol));
                        }

                        break;
                    }
                }

                targetRow += direction[0];
                targetCol += direction[1];
            }
        }

        return moves;
    }

    // ========================================================
    // 7. QUÂN TƯỢNG
    // ========================================================

    private List<Position> getElephantMoves(
            Piece[][] board,
            int row,
            int col,
            Piece piece) {

        List<Position> moves = new ArrayList<>();

        for (int[] direction : DIAGONAL_DIRECTIONS) {

            int dRow = direction[0] * 2;
            int dCol = direction[1] * 2;

            int targetRow = row + dRow;
            int targetCol = col + dCol;

            int eyeRow = row + dRow / 2;
            int eyeCol = col + dCol / 2;

            if (!isInsideBoard(targetRow, targetCol)) {
                continue;
            }

            if ("red".equals(piece.color())
                    && targetRow < 5) {
                continue;
            }

            if ("black".equals(piece.color())
                    && targetRow > 4) {
                continue;
            }

            if (board[eyeRow][eyeCol] != null) {
                continue;
            }

            if (canLand(board, piece, targetRow, targetCol)) {
                moves.add(new Position(targetRow, targetCol));
            }
        }

        return moves;
    }

    // ========================================================
    // 8. QUÂN SĨ
    // ========================================================

    private List<Position> getAdvisorMoves(
            Piece[][] board,
            int row,
            int col,
            Piece piece) {

        List<Position> moves = new ArrayList<>();

        for (int[] direction : DIAGONAL_DIRECTIONS) {

            int targetRow = row + direction[0];
            int targetCol = col + direction[1];

            if (!isInsideBoard(targetRow, targetCol)) {
                continue;
            }

            if (!isInsidePalace(
                    targetRow, targetCol, piece.color())) {
                continue;
            }

            if (canLand(board, piece, targetRow, targetCol)) {
                moves.add(new Position(targetRow, targetCol));
            }
        }

        return moves;
    }

    // ========================================================
    // 9. QUÂN TƯỚNG
    // ========================================================

    private List<Position> getGeneralMoves(
            Piece[][] board,
            int row,
            int col,
            Piece piece) {

        List<Position> moves = new ArrayList<>();

        for (int[] direction : ROOK_DIRECTIONS) {

            int targetRow = row + direction[0];
            int targetCol = col + direction[1];

            if (!isInsideBoard(targetRow, targetCol)) {
                continue;
            }

            if (!isInsidePalace(
                    targetRow, targetCol, piece.color())) {
                continue;
            }

            if (canLand(board, piece, targetRow, targetCol)) {
                moves.add(new Position(targetRow, targetCol));
            }
        }

        return moves;
    }

    // ========================================================
    // 10. QUÂN TỐT
    // ========================================================

    private List<Position> getSoldierMoves(
            Piece[][] board,
            int row,
            int col,
            Piece piece) {

        List<Position> moves = new ArrayList<>();

        int forward = "red".equals(piece.color()) ? -1 : 1;

        int forwardRow = row + forward;

        if (isInsideBoard(forwardRow, col)
                && canLand(board, piece, forwardRow, col)) {

            moves.add(new Position(forwardRow, col));
        }

        boolean hasCrossedRiver =
                ("red".equals(piece.color()) && row <= 4)
                || ("black".equals(piece.color()) && row >= 5);

        if (hasCrossedRiver) {

            for (int dCol : new int[]{-1, 1}) {

                int targetCol = col + dCol;

                if (isInsideBoard(row, targetCol)
                        && canLand(board, piece, row, targetCol)) {

                    moves.add(new Position(row, targetCol));
                }
            }
        }

        return moves;
    }

    // ========================================================
    // 11. TỔNG HỢP NƯỚC ĐI CƠ BẢN
    // ========================================================

    private List<Position> getPseudoLegalMoves(
            Piece[][] board,
            int row,
            int col) {

        if (!isInsideBoard(row, col)) {
            return List.of();
        }

        Piece piece = board[row][col];

        if (piece == null) {
            return List.of();
        }

        return switch (piece.type()) {
            case "rook" ->
                    getRookMoves(board, row, col, piece);

            case "horse" ->
                    getHorseMoves(board, row, col, piece);

            case "cannon" ->
                    getCannonMoves(board, row, col, piece);

            case "elephant" ->
                    getElephantMoves(board, row, col, piece);

            case "advisor" ->
                    getAdvisorMoves(board, row, col, piece);

            case "general" ->
                    getGeneralMoves(board, row, col, piece);

            case "soldier" ->
                    getSoldierMoves(board, row, col, piece);

            default -> List.of();
        };
    }

    // ========================================================
    // 12. TÌM VỊ TRÍ TƯỚNG
    // ========================================================

    private Position findGeneralPosition(
            Piece[][] board,
            String color) {

        for (int row = 0; row < 10; row++) {
            for (int col = 0; col < 9; col++) {

                Piece piece = board[row][col];

                if (piece != null
                        && "general".equals(piece.type())
                        && color.equals(piece.color())) {

                    return new Position(row, col);
                }
            }
        }

        return null;
    }

    // ========================================================
    // 13. KIỂM TRA HAI TƯỚNG ĐỐI MẶT
    // ========================================================

    private boolean areGeneralsFacing(Piece[][] board) {

        Position red = findGeneralPosition(board, "red");
        Position black = findGeneralPosition(board, "black");

        if (red == null || black == null) {
            return false;
        }

        if (red.col() != black.col()) {
            return false;
        }

        int startRow = Math.min(red.row(), black.row());
        int endRow = Math.max(red.row(), black.row());

        for (int row = startRow + 1; row < endRow; row++) {

            if (board[row][red.col()] != null) {
                return false;
            }
        }

        return true;
    }

    // ========================================================
    // 14. SAO CHÉP BÀN CỜ
    // ========================================================

    private Piece[][] copyBoard(Piece[][] board) {

        Piece[][] copiedBoard = new Piece[10][9];

        for (int row = 0; row < 10; row++) {
            copiedBoard[row] = board[row].clone();
        }

        return copiedBoard;
    }

    // ========================================================
    // 15. KIỂM TRA Ô CÓ BỊ QUÂN ĐỐI PHƯƠNG TẤN CÔNG
    // ========================================================

    private boolean isSquareAttacked(
            Piece[][] board,
            int row,
            int col,
            String attackingColor) {

        String defendingColor =
                "red".equals(attackingColor) ? "black" : "red";

        Piece[][] attackBoard = copyBoard(board);

        // Thay vị trí cần kiểm tra bằng quân giả
        attackBoard[row][col] = new Piece(
                "__attack_target__",
                "soldier",
                defendingColor,
                ""
        );

        for (int sourceRow = 0; sourceRow < 10; sourceRow++) {
            for (int sourceCol = 0; sourceCol < 9; sourceCol++) {

                Piece piece = board[sourceRow][sourceCol];

                if (piece == null
                        || !attackingColor.equals(piece.color())) {
                    continue;
                }

                List<Position> attackMoves =
                        getPseudoLegalMoves(
                                attackBoard,
                                sourceRow,
                                sourceCol
                        );

                boolean attacksTarget = attackMoves.stream()
                        .anyMatch(move ->
                                move.row() == row
                                && move.col() == col);

                if (attacksTarget) {
                    return true;
                }
            }
        }

        return false;
    }

    // ========================================================
    // 16. KIỂM TRA TƯỚNG BỊ CHIẾU
    // ========================================================

    private boolean isGeneralInCheck(
            Piece[][] board,
            String color) {

        Position general = findGeneralPosition(board, color);

        if (general == null) {
            return true;
        }

        if (areGeneralsFacing(board)) {
            return true;
        }

        String opponent =
                "red".equals(color) ? "black" : "red";

        return isSquareAttacked(
                board,
                general.row(),
                general.col(),
                opponent
        );
    }

    // ========================================================
    // 17. MÔ PHỎNG NƯỚC ĐI
    // ========================================================

    private Piece[][] simulateMove(
            Piece[][] board,
            int fromRow,
            int fromCol,
            int toRow,
            int toCol) {

        Piece[][] nextBoard = copyBoard(board);

        Piece movingPiece = nextBoard[fromRow][fromCol];

        nextBoard[toRow][toCol] = movingPiece;
        nextBoard[fromRow][fromCol] = null;

        return nextBoard;
    }

    // ========================================================
    // 18. LẤY NƯỚC ĐI HỢP LỆ
    // ========================================================

    private List<Position> getLegalMoves(
            Piece[][] board,
            int row,
            int col) {

        if (!isInsideBoard(row, col)) {
            return List.of();
        }

        Piece piece = board[row][col];

        if (piece == null) {
            return List.of();
        }

        List<Position> pseudoMoves =
                getPseudoLegalMoves(board, row, col);

        List<Position> legalMoves = new ArrayList<>();

        for (Position move : pseudoMoves) {

            Piece target =
                    board[move.row()][move.col()];

            if (target != null
                    && (
                        target.color().equals(piece.color())
                        || "general".equals(target.type())
                    )) {
                continue;
            }

            Piece[][] simulatedBoard = simulateMove(
                    board,
                    row,
                    col,
                    move.row(),
                    move.col()
            );

            if (!isGeneralInCheck(
                    simulatedBoard, piece.color())) {

                legalMoves.add(move);
            }
        }

        return legalMoves;
    }

    // ========================================================
    // 19. KIỂM TRA TOÀN BỘ NƯỚC ĐI CỦA MỘT PHE
    // ========================================================

    private List<Position> getAllLegalMoves(
            Piece[][] board,
            String color) {

        List<Position> allMoves = new ArrayList<>();

        for (int row = 0; row < 10; row++) {
            for (int col = 0; col < 9; col++) {

                Piece piece = board[row][col];

                if (piece == null
                        || !color.equals(piece.color())) {
                    continue;
                }

                allMoves.addAll(
                        getLegalMoves(board, row, col));
            }
        }

        return allMoves;
    }

    // ========================================================
    // 20. KIỂM TRA VÀ THỰC HIỆN NƯỚC ĐI
    // ========================================================

    public MoveResult validateAndApplyMove(
            JsonNode boardState,
            int fromRow,
            int fromCol,
            int toRow,
            int toCol,
            String playerColor) {

        if (!isInsideBoard(fromRow, fromCol)
                || !isInsideBoard(toRow, toCol)) {

            throw new IllegalArgumentException(
                    "Tọa độ nước đi nằm ngoài bàn cờ");
        }

        if (fromRow == toRow && fromCol == toCol) {
            throw new IllegalArgumentException(
                    "Vị trí đi và vị trí đến không được giống nhau");
        }

        String normalizedColor = normalizeColor(playerColor);

        Piece[][] board = parseBoard(boardState);

        Piece movingPiece = board[fromRow][fromCol];

        if (movingPiece == null) {
            throw new IllegalArgumentException(
                    "Không có quân cờ tại vị trí xuất phát");
        }

        if (!normalizedColor.equals(movingPiece.color())) {
            throw new IllegalArgumentException(
                    "Bạn không được di chuyển quân cờ của đối phương");
        }

        List<Position> legalMoves =
                getLegalMoves(board, fromRow, fromCol);

        boolean isLegal = legalMoves.stream()
                .anyMatch(move ->
                        move.row() == toRow
                        && move.col() == toCol);

        if (!isLegal) {
            throw new IllegalArgumentException(
                    "Nước đi không hợp lệ theo luật cờ tướng");
        }

        Piece capturedPiece = board[toRow][toCol];

        JsonNode updatedBoard = createMovedJsonBoard(
                boardState,
                fromRow,
                fromCol,
                toRow,
                toCol
        );

        return new MoveResult(
                updatedBoard,
                toPieceInfo(movingPiece),
                toPieceInfo(capturedPiece)
        );
    }

    // ========================================================
    // 21. TẠO JSON BÀN CỜ SAU KHI DI CHUYỂN
    // ========================================================

    private JsonNode createMovedJsonBoard(
            JsonNode boardState,
            int fromRow,
            int fromCol,
            int toRow,
            int toCol) {

        ArrayNode updatedBoard =
                objectMapper.createArrayNode();

        JsonNode movingPiece =
                boardState.get(fromRow).get(fromCol);

        for (int row = 0; row < 10; row++) {

            ArrayNode newRow =
                    objectMapper.createArrayNode();

            for (int col = 0; col < 9; col++) {

                if (row == fromRow && col == fromCol) {
                    newRow.addNull();
                    continue;
                }

                if (row == toRow && col == toCol) {
                    newRow.add(movingPiece.deepCopy());
                    continue;
                }

                JsonNode currentPiece =
                        boardState.get(row).get(col);

                if (currentPiece == null || currentPiece.isNull()) {
                    newRow.addNull();
                } else {
                    newRow.add(currentPiece.deepCopy());
                }
            }

            updatedBoard.add(newRow);
        }

        return updatedBoard;
    }

    // ========================================================
    // 22. KIỂM TRA TRẠNG THÁI VÁN CỜ
    // ========================================================

    public GameStatus evaluateGame(
            JsonNode boardState,
            String sideToMove) {

        String color = normalizeColor(sideToMove);

        Piece[][] board = parseBoard(boardState);

        boolean isCheck =
                isGeneralInCheck(board, color);

        boolean hasLegalMoves =
                !getAllLegalMoves(board, color).isEmpty();

        return new GameStatus(
                isCheck,
                hasLegalMoves
        );
    }

    // ========================================================
    // 23. TẠO KHÓA THẾ CỜ (91 KÝ TỰ) ĐỂ PHÁT HIỆN LẶP NƯỚC
    // ========================================================

    public String computePositionKey(
            JsonNode boardState,
            String sideToMove) {

        Piece[][] board = parseBoard(boardState);
        String turn = normalizeColor(sideToMove);
        StringBuilder sb = new StringBuilder(91);

        for (int r = 0; r < 10; r++) {
            for (int c = 0; c < 9; c++) {
                Piece p = board[r][c];
                if (p == null) {
                    sb.append('.');
                } else {
                    char ch = switch (p.type()) {
                        case "rook" -> 'r';
                        case "horse" -> 'h';
                        case "elephant" -> 'e';
                        case "advisor" -> 'a';
                        case "general" -> 'g';
                        case "cannon" -> 'c';
                        case "soldier" -> 's';
                        default -> '?';
                    };
                    if ("red".equals(p.color())) {
                        ch = Character.toUpperCase(ch);
                    }
                    sb.append(ch);
                }
            }
        }

        sb.append("red".equals(turn) ? 'R' : 'B');
        return sb.toString();
    }
}
