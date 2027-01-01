
/*
 * KỲ ĐẠO TRANH HÙNG
 * BÀI 08.4 + 08.5
 * ALPHA-BETA PRUNING + MOVE ORDERING
 */

import {
    generateAllMoves,
    makeMove
} from "./minimax";

import {
    evaluateBoard,
    MATE_SCORE
} from "./evaluation";

import {
    orderMoves
} from "./moveOrdering";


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
// 3. THUẬT TOÁN ALPHA-BETA ĐỆ QUY
// ==========================================

function alphaBetaScore(
    board,
    depth,
    currentTurn,
    aiColor,
    alpha,
    beta,
    stats
) {
    stats.nodesVisited++;

    // Sinh nước đi hợp lệ.
    const moves = generateAllMoves(
        board,
        currentTurn
    );

    // ------------------------------------------
    // KIỂM TRA VÁN ĐẤU KẾT THÚC
    // ------------------------------------------

    if (moves.length === 0) {
        stats.terminalNodes++;

        if (currentTurn === aiColor) {
            return -MATE_SCORE - depth;
        }

        return MATE_SCORE + depth;
    }

    // ------------------------------------------
    // ĐIỀU KIỆN DỪNG
    // ------------------------------------------

    if (depth <= 0) {
        stats.leavesEvaluated++;

        return evaluateBoard(
            board,
            aiColor
        );
    }

    // ------------------------------------------
    // MOVE ORDERING
    // ------------------------------------------

    const orderedMoves = orderMoves(
        board,
        moves
    );

    stats.orderingCalls++;
    stats.movesScored += moves.length;

    const isMaximizing =
        currentTurn === aiColor;


    // ==========================================
    // 4. MAX – LƯỢT AI
    // ==========================================

    if (isMaximizing) {
        let bestScore = -Infinity;

        for (let i = 0; i < orderedMoves.length; i++) {
            const move = orderedMoves[i];

            const nextBoard = makeMove(
                board,
                move
            );

            const score = alphaBetaScore(
                nextBoard,
                depth - 1,
                getOpponentColor(currentTurn),
                aiColor,
                alpha,
                beta,
                stats
            );

            bestScore = Math.max(
                bestScore,
                score
            );

            // Cập nhật Alpha.
            alpha = Math.max(
                alpha,
                bestScore
            );

            // Cắt nhánh.
            if (alpha >= beta) {
                stats.cutoffs++;

                stats.prunedMoves +=
                    orderedMoves.length - i - 1;

                break;
            }
        }

        return bestScore;
    }


    // ==========================================
    // 5. MIN – LƯỢT ĐỐI THỦ
    // ==========================================

    let bestScore = Infinity;

    for (let i = 0; i < orderedMoves.length; i++) {
        const move = orderedMoves[i];

        const nextBoard = makeMove(
            board,
            move
        );

        const score = alphaBetaScore(
            nextBoard,
            depth - 1,
            getOpponentColor(currentTurn),
            aiColor,
            alpha,
            beta,
            stats
        );

        bestScore = Math.min(
            bestScore,
            score
        );

        // Cập nhật Beta.
        beta = Math.min(
            beta,
            bestScore
        );

        // Cắt nhánh.
        if (alpha >= beta) {
            stats.cutoffs++;

            stats.prunedMoves +=
                orderedMoves.length - i - 1;

            break;
        }
    }

    return bestScore;
}


// ==========================================
// 6. TÌM NƯỚC ĐI TỐT NHẤT
// ==========================================

export function findBestMoveAlphaBeta(
    board,
    aiColor = "black",
    depth = 2
) {
    const side = normalizeColor(aiColor);

    if (!side) {
        throw new Error(
            "Màu AI không hợp lệ. Hãy dùng red hoặc black."
        );
    }

    if (
        !Number.isInteger(depth) ||
        depth < 1
    ) {
        throw new Error(
            "Độ sâu phải là số nguyên lớn hơn hoặc bằng 1."
        );
    }

    // Sinh nước đi của AI.
    const moves = generateAllMoves(
        board,
        side
    );

    const stats = {
        nodesVisited: 0,
        leavesEvaluated: 0,
        terminalNodes: 0,
        cutoffs: 0,
        prunedMoves: 0,
        orderingCalls: 0,
        movesScored: 0
    };

    // AI không còn nước đi.
    if (moves.length === 0) {
        return {
            move: null,
            score: -MATE_SCORE,
            ...stats
        };
    }

    // Sắp xếp nước đi tại nút gốc.
    const orderedMoves = orderMoves(
        board,
        moves
    );

    stats.orderingCalls++;
    stats.movesScored += moves.length;

    let bestMove = null;
    let bestScore = -Infinity;

    let alpha = -Infinity;
    const beta = Infinity;

    // AI luôn là MAX ở nút gốc.
    for (const move of orderedMoves) {
        const nextBoard = makeMove(
            board,
            move
        );

        const score = alphaBetaScore(
            nextBoard,
            depth - 1,
            getOpponentColor(side),
            side,
            alpha,
            beta,
            stats
        );

        if (score > bestScore) {
            bestScore = score;
            bestMove = move;
        }

        alpha = Math.max(
            alpha,
            bestScore
        );
    }

    return {
        move: bestMove,
        score: bestScore,
        ...stats
    };
}
    