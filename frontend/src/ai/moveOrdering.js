
/*
 * KỲ ĐẠO TRANH HÙNG
 * BÀI 08.5 – MOVE ORDERING
 *
 * Nhiệm vụ:
 * 1. Ưu tiên nước đi ăn quân.
 * 2. Ưu tiên nước đi chiếu Tướng.
 * 3. Ưu tiên nước đi cải thiện vị trí.
 * 4. Sắp xếp nước đi trước khi Alpha-Beta phân tích.
 */

import { makeMove } from "./minimax";

import {
    getPieceValue,
    getPositionBonus
} from "./evaluation";

import {
    isGeneralInCheck
} from "../game/movementRules";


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
// 3. TÍNH ĐIỂM ƯU TIÊN CHO MỘT NƯỚC ĐI
// ==========================================

export function scoreMove(board, move) {
    const {
        fromRow,
        fromCol,
        toRow,
        toCol
    } = move;

    const movingPiece = board[fromRow]?.[fromCol];
    const capturedPiece = board[toRow]?.[toCol];

    if (!movingPiece) {
        return -Infinity;
    }

    const movingColor = normalizeColor(movingPiece.color);

    if (!movingColor) {
        return -Infinity;
    }

    let score = 0;

    // ------------------------------------------
    // ƯU TIÊN 1: ĂN QUÂN
    // ------------------------------------------

    if (capturedPiece) {
        const victimValue = getPieceValue(capturedPiece);
        const attackerValue = getPieceValue(movingPiece);

        // Ưu tiên ăn quân giá trị cao.
        // MVV-LVA: Most Valuable Victim - Least Valuable Attacker.
        score += (
            1_000_000 +
            victimValue * 100 -
            attackerValue
        );
    }

    // Mô phỏng nước đi.
    const nextBoard = makeMove(board, move);

    // ------------------------------------------
    // ƯU TIÊN 2: CHIẾU TƯỚNG
    // ------------------------------------------

    const opponentColor = getOpponentColor(movingColor);

    if (isGeneralInCheck(nextBoard, opponentColor)) {
        score += 100_000;
    }

    // ------------------------------------------
    // ƯU TIÊN 3: CẢI THIỆN VỊ TRÍ
    // ------------------------------------------

    const oldPositionScore = getPositionBonus(
        movingPiece,
        fromRow,
        fromCol
    );

    const newPositionScore = getPositionBonus(
        movingPiece,
        toRow,
        toCol
    );

    const positionGain =
        newPositionScore - oldPositionScore;

    score += positionGain * 10;

    return score;
}


// ==========================================
// 4. SẮP XẾP DANH SÁCH NƯỚC ĐI
// ==========================================

export function orderMoves(board, moves) {
    if (!Array.isArray(moves)) {
        throw new Error(
            "Danh sách nước đi không hợp lệ."
        );
    }

    return moves
        .map((move, index) => ({
            move,
            index,
            score: scoreMove(board, move)
        }))
        .sort((a, b) => {
            // Điểm ưu tiên cao đứng trước.
            // Giữ thứ tự cũ khi hai nước có cùng điểm.
            return (
                b.score - a.score ||
                a.index - b.index
            );
        })
        .map(item => item.move);
}
