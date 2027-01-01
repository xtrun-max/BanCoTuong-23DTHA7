
/*
 * KỲ ĐẠO TRANH HÙNG
 * BÀI 08.8 – AI ENGINE TESTS
 *
 * Kiểm thử:
 * 1. Khởi tạo bàn cờ.
 * 2. Đánh giá thế cờ.
 * 3. AI tìm nước đi ở các độ sâu.
 * 4. Kiểm tra nước ăn quân.
 * 5. Kiểm tra Move Ordering.
 * 6. Kiểm tra khả năng giải chiếu.
 * 7. Kiểm tra khả năng tạo nước chiếu.
 * 8. Kiểm tra mô phỏng bàn cờ.
 * 9. So sánh Minimax và Alpha-Beta.
 * 10. Kiểm tra ba mức độ khó.
 */

import { createInitialBoard } from "../data/initialBoard";

import {
    getLegalMoves,
    isGeneralInCheck
} from "../game/movementRules";

import {
    evaluateBoard
} from "./evaluation";

import {
    generateAllMoves,
    makeMove,
    findBestMove
} from "./minimax";

import {
    findBestMoveAlphaBeta
} from "./alphaBeta";

import {
    scoreMove,
    orderMoves
} from "./moveOrdering";

import {
    AI_DIFFICULTIES
} from "./aiConfig";

import {
    createCheckEscapePosition,
    createCheckingMovePosition
} from "./aiTestPositions";


// ==========================================
// 1. HÀM KIỂM TRA ĐIỀU KIỆN
// ==========================================

function assert(condition, message) {

    if (!condition) {
        throw new Error(message);
    }

}


// ==========================================
// 2. KIỂM TRA NƯỚC ĐI CÓ HỢP LỆ KHÔNG
// ==========================================

function isLegalMove(board, move, color) {

    if (!move) {
        return false;
    }

    const piece = board[move.fromRow]?.[move.fromCol];

    if (!piece || piece.color !== color) {
        return false;
    }

    const legalMoves = getLegalMoves(
        board,
        move.fromRow,
        move.fromCol
    );

    return legalMoves.some(
        item =>
            item.row === move.toRow &&
            item.col === move.toCol
    );

}


// ==========================================
// 3. HÀM CHẠY MỘT TEST
// ==========================================

function runTest(name, callback) {

    try {

        const detail = callback();

        return {
            test: name,
            result: "PASS",
            detail: String(detail ?? "Đạt yêu cầu")
        };

    } catch (error) {

        return {
            test: name,
            result: "FAIL",
            detail: error.message
        };

    }

}


// ==========================================
// 4. CHƯƠNG TRÌNH KIỂM THỬ CHÍNH
// ==========================================

export function runAITests() {

    console.clear();

    console.log(
        "KỲ ĐẠO TRANH HÙNG – AI ENGINE TESTS"
    );


    const results = [];


    // ------------------------------------------
    // TEST 1: KHỞI TẠO BÀN CỜ
    // ------------------------------------------

    results.push(
        runTest(
            "Bàn cờ khởi đầu có đủ 32 quân",
            () => {

                const board = createInitialBoard();

                const count = board
                    .flat()
                    .filter(Boolean)
                    .length;

                assert(
                    count === 32,
                    `Số quân không chính xác: ${count}`
                );

                return `${count} quân cờ`;

            }
        )
    );


    // ------------------------------------------
    // TEST 2: ĐÁNH GIÁ THẾ CỜ BAN ĐẦU
    // ------------------------------------------

    results.push(
        runTest(
            "Đánh giá bàn cờ ban đầu cân bằng",
            () => {

                const board = createInitialBoard();

                const blackScore = evaluateBoard(
                    board,
                    "black"
                );

                const redScore = evaluateBoard(
                    board,
                    "red"
                );

                assert(
                    blackScore === 0 && redScore === 0,
                    `Điểm không cân bằng: Đen ${blackScore}, Đỏ ${redScore}`
                );

                return `Đen ${blackScore}; Đỏ ${redScore}`;

            }
        )
    );


    // ------------------------------------------
    // TEST 3, 4, 5: AI TÌM NƯỚC ĐI THEO ĐỘ SÂU
    // ------------------------------------------

    for (const depth of [1, 2, 3]) {

        results.push(
            runTest(
                `AI tìm nước đi hợp lệ ở Depth ${depth}`,
                () => {

                    const board = createInitialBoard();

                    const result = findBestMoveAlphaBeta(
                        board,
                        "black",
                        depth
                    );

                    assert(
                        result.move !== null,
                        "AI không tìm được nước đi."
                    );

                    assert(
                        isLegalMove(
                            board,
                            result.move,
                            "black"
                        ),
                        "AI chọn nước đi không hợp lệ."
                    );

                    assert(
                        Number.isFinite(result.score),
                        "Điểm đánh giá không hợp lệ."
                    );

                    return (
                        `Score ${result.score}; ` +
                        `Nodes ${result.nodesVisited}`
                    );

                }
            )
        );

    }


    // ------------------------------------------
    // TEST 6: ƯU TIÊN ĂN QUÂN
    // ------------------------------------------

    results.push(
        runTest(
            "Move Ordering ưu tiên nước ăn quân",
            () => {

                const board = createInitialBoard();

                const moves = generateAllMoves(
                    board,
                    "black"
                );

                const orderedMoves = orderMoves(
                    board,
                    moves
                );

                const firstMove = orderedMoves[0];

                const targetPiece = board[
                    firstMove.toRow
                ][
                    firstMove.toCol
                ];

                assert(
                    Boolean(targetPiece),
                    "Nước đầu tiên không phải nước ăn quân."
                );

                assert(
                    targetPiece.color !== "black",
                    "Nước đầu tiên không ăn quân đối phương."
                );

                return (
                    `Ưu tiên ăn ${targetPiece.type}; ` +
                    `score ${scoreMove(board, firstMove)}`
                );

            }
        )
    );


    // ------------------------------------------
    // TEST 7: AI THỰC HIỆN NƯỚC ĂN QUÂN
    // ------------------------------------------

    results.push(
        runTest(
            "AI chọn nước ăn quân ở thế cờ ban đầu",
            () => {

                const board = createInitialBoard();

                const result = findBestMoveAlphaBeta(
                    board,
                    "black",
                    2
                );

                const capturedPiece = board[
                    result.move.toRow
                ][
                    result.move.toCol
                ];

                assert(
                    Boolean(capturedPiece),
                    "AI không chọn nước ăn quân ở thế cờ kiểm thử."
                );

                assert(
                    capturedPiece.color === "red",
                    "AI không ăn quân Đỏ."
                );

                return (
                    `${result.move.fromRow},${result.move.fromCol} → ` +
                    `${result.move.toRow},${result.move.toCol}; ` +
                    `ăn ${capturedPiece.type}`
                );

            }
        )
    );


    // ------------------------------------------
    // TEST 8: MÔ PHỎNG KHÔNG THAY ĐỔI BÀN CỜ GỐC
    // ------------------------------------------

    results.push(
        runTest(
            "Mô phỏng nước đi không sửa bàn cờ gốc",
            () => {

                const board = createInitialBoard();

                const original = JSON.stringify(board);

                const result = findBestMoveAlphaBeta(
                    board,
                    "black",
                    2
                );

                makeMove(
                    board,
                    result.move
                );

                assert(
                    JSON.stringify(board) === original,
                    "Bàn cờ gốc đã bị thay đổi."
                );

                return "Bàn cờ gốc được giữ nguyên";

            }
        )
    );


    // ------------------------------------------
    // TEST 9: AI GIẢI CHIẾU
    // ------------------------------------------

    results.push(
        runTest(
            "AI tìm được nước đi thoát chiếu",
            () => {

                const board = createCheckEscapePosition();

                assert(
                    isGeneralInCheck(board, "black"),
                    "Thế cờ mẫu chưa tạo tình trạng Tướng Đen bị chiếu."
                );

                const result = findBestMoveAlphaBeta(
                    board,
                    "black",
                    1
                );

                assert(
                    result.move !== null,
                    "AI không tìm được nước giải chiếu."
                );

                const nextBoard = makeMove(
                    board,
                    result.move
                );

                assert(
                    !isGeneralInCheck(nextBoard, "black"),
                    "Sau nước đi, Tướng Đen vẫn bị chiếu."
                );

                return (
                    `${result.move.fromRow},${result.move.fromCol} → ` +
                    `${result.move.toRow},${result.move.toCol}`
                );

            }
        )
    );


    // ------------------------------------------
    // TEST 10: MOVE ORDERING NHẬN DIỆN NƯỚC CHIẾU
    // ------------------------------------------

    results.push(
        runTest(
            "Move Ordering ưu tiên nước chiếu Tướng",
            () => {

                const board = createCheckingMovePosition();

                const moves = generateAllMoves(
                    board,
                    "black"
                );

                const checkingMoves = moves.filter(move => {

                    const nextBoard = makeMove(
                        board,
                        move
                    );

                    return isGeneralInCheck(
                        nextBoard,
                        "red"
                    );

                });

                assert(
                    checkingMoves.length > 0,
                    "Không tìm thấy nước đi chiếu Tướng trong thế cờ mẫu."
                );

                const checkMove = checkingMoves[0];

                const checkScore = scoreMove(
                    board,
                    checkMove
                );

                const quietMove = moves.find(move => {

                    if (
                        board[move.toRow][move.toCol] !== null
                    ) {
                        return false;
                    }

                    const nextBoard = makeMove(
                        board,
                        move
                    );

                    return !isGeneralInCheck(
                        nextBoard,
                        "red"
                    );

                });

                assert(
                    quietMove !== undefined,
                    "Không tìm được nước đi thông thường để so sánh."
                );

                const quietScore = scoreMove(
                    board,
                    quietMove
                );

                assert(
                    checkScore > quietScore,
                    "Nước chiếu không được ưu tiên hơn nước đi thông thường."
                );

                return (
                    `Điểm nước chiếu ${checkScore}; ` +
                    `điểm nước thường ${quietScore}`
                );

            }
        )
    );


    // ------------------------------------------
    // TEST 11: AI TÌM ĐƯỢC NƯỚC CHIẾU
    // ------------------------------------------

    results.push(
        runTest(
            "AI có thể tạo nước chiếu Tướng",
            () => {

                const board = createCheckingMovePosition();

                const moves = generateAllMoves(
                    board,
                    "black"
                );

                const checkingMove = moves.find(move => {

                    const nextBoard = makeMove(
                        board,
                        move
                    );

                    return isGeneralInCheck(
                        nextBoard,
                        "red"
                    );

                });

                assert(
                    checkingMove !== undefined,
                    "AI không có nước chiếu trong thế cờ mẫu."
                );

                const nextBoard = makeMove(
                    board,
                    checkingMove
                );

                assert(
                    isGeneralInCheck(nextBoard, "red"),
                    "Nước đi mẫu không tạo ra chiếu Tướng."
                );

                return (
                    `${checkingMove.fromRow},${checkingMove.fromCol} → ` +
                    `${checkingMove.toRow},${checkingMove.toCol}`
                );

            }
        )
    );


    // ------------------------------------------
    // TEST 12: SO SÁNH MINIMAX VÀ ALPHA-BETA
    // ------------------------------------------

    results.push(
        runTest(
            "Minimax và Alpha-Beta có cùng điểm số",
            () => {

                const board = createInitialBoard();

                const minimaxResult = findBestMove(
                    board,
                    "black",
                    2
                );

                const alphaBetaResult =
                    findBestMoveAlphaBeta(
                        board,
                        "black",
                        2
                    );

                assert(
                    minimaxResult.score === alphaBetaResult.score,
                    (
                        `Điểm khác nhau: Minimax ${minimaxResult.score}; ` +
                        `Alpha-Beta ${alphaBetaResult.score}`
                    )
                );

                return `Cả hai cùng đạt ${minimaxResult.score}`;

            }
        )
    );


    // ------------------------------------------
    // TEST 13: ALPHA-BETA GIẢM SỐ NÚT TÌM KIẾM
    // ------------------------------------------

    results.push(
        runTest(
            "Alpha-Beta + Move Ordering giảm số nút",
            () => {

                const board = createInitialBoard();

                const minimaxResult = findBestMove(
                    board,
                    "black",
                    2
                );

                const alphaBetaResult =
                    findBestMoveAlphaBeta(
                        board,
                        "black",
                        2
                    );

                assert(
                    alphaBetaResult.nodesVisited <
                    minimaxResult.nodesVisited,
                    (
                        `Minimax ${minimaxResult.nodesVisited}; ` +
                        `Alpha-Beta ${alphaBetaResult.nodesVisited}`
                    )
                );

                const reduced =
                    minimaxResult.nodesVisited -
                    alphaBetaResult.nodesVisited;

                return (
                    `Giảm ${reduced} nút; ` +
                    `${alphaBetaResult.nodesVisited} / ` +
                    `${minimaxResult.nodesVisited}`
                );

            }
        )
    );


    // ------------------------------------------
    // TEST 14: CẤU HÌNH BA MỨC ĐỘ KHÓ
    // ------------------------------------------

    results.push(
        runTest(
            "Ba mức độ khó AI có cấu hình chính xác",
            () => {

                assert(
                    AI_DIFFICULTIES.easy.depth === 1,
                    "Depth Dễ phải bằng 1."
                );

                assert(
                    AI_DIFFICULTIES.medium.depth === 2,
                    "Depth Trung bình phải bằng 2."
                );

                assert(
                    AI_DIFFICULTIES.hard.depth === 3,
                    "Depth Khó phải bằng 3."
                );

                return "Dễ 1; Trung bình 2; Khó 3";

            }
        )
    );


    // ==========================================
    // 5. TỔNG HỢP KẾT QUẢ
    // ==========================================

    console.table(results);

    const passed = results.filter(
        item => item.result === "PASS"
    ).length;

    const failed = results.filter(
        item => item.result === "FAIL"
    ).length;

    console.log("--------------------------------");

    console.log(
        `Tổng: ${results.length} | PASS: ${passed} | FAIL: ${failed}`
    );

    console.log("--------------------------------");


    return {
        total: results.length,
        passed,
        failed,
        results
    };

}
