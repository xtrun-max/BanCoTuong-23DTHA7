
/*
 * KỲ ĐẠO TRANH HÙNG
 * BÀI 08.3 – MINIMAX ALGORITHM
 *
 * Chức năng:
 * 1. Tạo danh sách nước đi hợp lệ.
 * 2. Mô phỏng nước đi.
 * 3. Phân tích lượt của AI và đối thủ.
 * 4. Tính điểm bằng Evaluation Function.
 * 5. Tìm nước đi tốt nhất.
 */

import { getLegalMoves } from "../game/movementRules";
import {
    evaluateBoard,
    MATE_SCORE
} from "./evaluation";


// ==========================================
// 1. CHUẨN HÓA MÀU QUÂN
// ==========================================

function normalizeColor(color) {
    const value = String(color ?? "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d");

    if (value === "red" || value === "do") {
        return "red";
    }

    if (value === "black" || value === "den") {
        return "black";
    }

    return null;
}


// ==========================================
// 2. LẤY MÀU ĐỐI PHƯƠNG
// ==========================================

function getOpponentColor(color) {
    return color === "red" ? "black" : "red";
}


// ==========================================
// 3. ĐỌC TỌA ĐỘ ĐÍCH CỦA NƯỚC ĐI
// ==========================================

function getDestination(move) {
    if (Array.isArray(move)) {
        return {
            row: move[0],
            col: move[1]
        };
    }

    if (!move || typeof move !== "object") {
        throw new Error("Nước đi không hợp lệ.");
    }

    const row =
        move.row ??
        move.toRow ??
        move.r ??
        move.to?.row;

    const col =
        move.col ??
        move.toCol ??
        move.c ??
        move.to?.col;

    if (
        !Number.isInteger(row) ||
        !Number.isInteger(col)
    ) {
        throw new Error(
            "Không xác định được tọa độ nước đi từ getLegalMoves()."
        );
    }

    return { row, col };
}


// ==========================================
// 4. TẠO DANH SÁCH TOÀN BỘ NƯỚC ĐI HỢP LỆ
// ==========================================

export function generateAllMoves(board, color) {
    const side = normalizeColor(color);

    if (!side) {
        throw new Error("Màu quân không hợp lệ.");
    }

    const moves = [];

    for (let row = 0; row < 10; row++) {
        for (let col = 0; col < 9; col++) {
            const piece = board[row]?.[col];

            if (!piece) {
                continue;
            }

            if (normalizeColor(piece.color) !== side) {
                continue;
            }

            const destinations =
                getLegalMoves(board, row, col);

            for (const destination of destinations) {
                const target = getDestination(destination);

                moves.push({
                    fromRow: row,
                    fromCol: col,
                    toRow: target.row,
                    toCol: target.col
                });
            }
        }
    }

    return moves;
}


// ==========================================
// 5. MÔ PHỎNG NƯỚC ĐI
// ==========================================

export function makeMove(board, move) {
    const {
        fromRow,
        fromCol,
        toRow,
        toCol
    } = move;

    // Kiểm tra tọa độ.
    const isValidCoordinate = (row, col) =>
        Number.isInteger(row) &&
        Number.isInteger(col) &&
        row >= 0 &&
        row < 10 &&
        col >= 0 &&
        col < 9;

    if (
        !isValidCoordinate(fromRow, fromCol) ||
        !isValidCoordinate(toRow, toCol)
    ) {
        throw new Error("Tọa độ nước đi nằm ngoài bàn cờ.");
    }

    const piece = board[fromRow][fromCol];

    if (!piece) {
        throw new Error("Không tìm thấy quân cờ tại vị trí xuất phát.");
    }

    // Tạo bản sao bàn cờ.
    const nextBoard = board.map(row => [...row]);

    // Di chuyển quân trên bàn cờ mô phỏng.
    nextBoard[toRow][toCol] = piece;
    nextBoard[fromRow][fromCol] = null;

    return nextBoard;
}


// ==========================================
// 6. THUẬT TOÁN MINIMAX ĐỆ QUY
// ==========================================

function minimaxScore(
    board,
    depth,
    currentTurn,
    aiColor,
    stats
) {
    stats.nodesVisited++;

    // Lấy các nước đi hợp lệ của bên đang đến lượt.
    const moves = generateAllMoves(
        board,
        currentTurn
    );

    // Không còn nước đi hợp lệ:
    // Bên đang đến lượt sẽ thua.
    if (moves.length === 0) {
        if (currentTurn === aiColor) {
            // AI thua.
            return -MATE_SCORE - depth;
        }

        // Đối thủ thua, AI thắng.
        return MATE_SCORE + depth;
    }

    // Đã đạt độ sâu tìm kiếm.
    // Đánh giá thế cờ hiện tại.
    if (depth <= 0) {
        return evaluateBoard(board, aiColor);
    }

    const isMaximizing = currentTurn === aiColor;

    let bestScore = isMaximizing
        ? -Infinity
        : Infinity;

    for (const move of moves) {
        // Mô phỏng nước đi.
        const nextBoard = makeMove(board, move);

        // Chuyển lượt cho bên đối phương.
        const nextTurn = getOpponentColor(currentTurn);

        // Gọi đệ quy để phân tích các lượt tiếp theo.
        const score = minimaxScore(
            nextBoard,
            depth - 1,
            nextTurn,
            aiColor,
            stats
        );

        if (isMaximizing) {
            // MAX lấy điểm cao nhất.
            bestScore = Math.max(bestScore, score);
        } else {
            // MIN lấy điểm thấp nhất.
            bestScore = Math.min(bestScore, score);
        }
    }

    return bestScore;
}


// ==========================================
// 7. TÌM NƯỚC ĐI TỐT NHẤT CHO AI
// ==========================================

export function findBestMove(
    board,
    aiColor = "black",
    depth = 2
) {
    const side = normalizeColor(aiColor);

    if (!side) {
        throw new Error(
            "AI chỉ có thể sử dụng màu red hoặc black."
        );
    }

    if (
        !Number.isInteger(depth) ||
        depth < 1
    ) {
        throw new Error(
            "Độ sâu tìm kiếm phải là số nguyên lớn hơn hoặc bằng 1."
        );
    }

    const moves = generateAllMoves(board, side);

    const stats = {
        nodesVisited: 0
    };

    // AI không còn nước đi.
    if (moves.length === 0) {
        return {
            move: null,
            score: -MATE_SCORE,
            nodesVisited: 0
        };
    }

    let bestMove = null;
    let bestScore = -Infinity;

    // AI luôn là MAX ở lượt gốc.
    for (const move of moves) {
        const nextBoard = makeMove(board, move);

        const score = minimaxScore(
            nextBoard,
            depth - 1,
            getOpponentColor(side),
            side,
            stats
        );

        if (score > bestScore) {
            bestScore = score;
            bestMove = move;
        }
    }

    return {
        move: bestMove,
        score: bestScore,
        nodesVisited: stats.nodesVisited
    };
}
