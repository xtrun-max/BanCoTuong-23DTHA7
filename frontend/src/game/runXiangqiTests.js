// ============================================================
// runXiangqiTests.js
// Chạy bộ kiểm thử Game Engine Cờ Tướng trên trình duyệt Vite.
// Cách chạy được ghi trong phần hướng dẫn của cuộc trò chuyện.
// ============================================================

import {
    getPseudoLegalMoves,
    getLegalMoves,
    getGameStatus,
    isGeneralInCheck,
    areGeneralsFacing,
} from "./movementRules.js";

import { testPositions } from "./xiangqiTestPositions.js";
import { createInitialBoard } from "../data/initialBoard.js";

function assert(condition, message) {
    if (!condition) {
        throw new Error(message || "Điều kiện kiểm thử không đúng.");
    }
}

function hasMove(moves, row, col) {
    return moves.some(move => move.row === row && move.col === col);
}

function runOne(name, testFunction) {
    try {
        const detail = testFunction();
        return {
            test: name,
            result: "PASS",
            detail: detail || "Đúng kết quả mong đợi",
        };
    } catch (error) {
        return {
            test: name,
            result: "FAIL",
            detail: error instanceof Error ? error.message : String(error),
        };
    }
}

export function runXiangqiTests() {
    const results = [];

    // --------------------------------------------------------
    // A. PHÁT HIỆN CHIẾU THEO TỪNG LOẠI QUÂN
    // --------------------------------------------------------

    results.push(runOne("Xe phát hiện chiếu", () => {
        const board = testPositions.rookCheck();
        assert(isGeneralInCheck(board, "red"), "Tướng Đỏ phải đang bị Xe Đen chiếu.");
        return "Xe tấn công thẳng cột Tướng";
    }));

    results.push(runOne("Pháo không ngòi không chiếu", () => {
        const board = testPositions.cannonNoScreen();
        assert(!isGeneralInCheck(board, "red"), "Pháo không có ngòi không được chiếu Tướng.");
        return "Không có quân làm ngòi";
    }));

    results.push(runOne("Pháo có đúng một ngòi thì chiếu", () => {
        const board = testPositions.cannonOneScreen();
        assert(isGeneralInCheck(board, "red"), "Pháo có một ngòi phải chiếu được Tướng.");
        return "Một quân chắn giữa Pháo và Tướng";
    }));

    results.push(runOne("Pháo không xuyên qua quân thứ hai", () => {
        const board = testPositions.cannonTwoScreens();
        assert(!isGeneralInCheck(board, "red"), "Pháo không được ăn xuyên qua quân đầu tiên sau ngòi.");
        return "Quân thứ hai chặn đường Pháo tới Tướng";
    }));

    results.push(runOne("Mã chiếu khi chân Mã trống", () => {
        const board = testPositions.horseCheck();
        assert(isGeneralInCheck(board, "red"), "Mã phải chiếu Tướng khi chân Mã trống.");
        return "Mã từ (7,3) tấn công (9,4)";
    }));

    results.push(runOne("Mã không chiếu khi chân Mã bị cản", () => {
        const board = testPositions.horseLegBlocked();
        assert(!isGeneralInCheck(board, "red"), "Chân Mã bị cản thì không được chiếu.");
        return "Có quân chắn tại chân Mã (8,3)";
    }));

    results.push(runOne("Tốt Đen phát hiện chiếu", () => {
        const board = testPositions.soldierCheck();
        assert(isGeneralInCheck(board, "red"), "Tốt Đen ở (8,4) phải chiếu Tướng Đỏ tại (9,4).");
        return "Tốt tiến một bước xuống hàng Tướng";
    }));

    // --------------------------------------------------------
    // B. HAI TƯỚNG ĐỐI MẶT
    // --------------------------------------------------------

    results.push(runOne("Hai Tướng có quân chắn thì không đối mặt", () => {
        const board = testPositions.generalsBlocked();
        assert(!areGeneralsFacing(board), "Xe chắn giữa hai Tướng nên không được coi là đối mặt.");
        return "Xe Đỏ đang chắn cùng cột";
    }));

    results.push(runOne("Hai Tướng cùng cột không có quân chắn", () => {
        const board = testPositions.generalsFacing();
        assert(areGeneralsFacing(board), "Hai Tướng phải được phát hiện là đang đối mặt.");
        assert(isGeneralInCheck(board, "red"), "Tướng Đỏ phải bị đe dọa khi hai Tướng đối mặt.");
        return "Phát hiện luật Tướng đối mặt";
    }));

    results.push(runOne("Không được rời quân chắn làm hai Tướng đối mặt", () => {
        const board = testPositions.generalsBlocked();
        const pseudo = getPseudoLegalMoves(board, 5, 4);
        const legal = getLegalMoves(board, 5, 4);
        assert(hasMove(pseudo, 5, 3), "Nước đi ngang phải hợp lệ về hình thức.");
        assert(!hasMove(legal, 5, 3), "Nước đi rời cột chắn phải bị loại.");
        return "Pseudo-legal có nước đi; Legal move phải loại nước đi đó";
    }));

    // --------------------------------------------------------
    // C. BẢO VỆ TƯỚNG VÀ THOÁT CHIẾU
    // --------------------------------------------------------

    results.push(runOne("Không cho tự mở đường Xe chiếu Tướng mình", () => {
        const board = testPositions.selfCheckPin();
        const pseudo = getPseudoLegalMoves(board, 8, 4);
        const legal = getLegalMoves(board, 8, 4);
        assert(hasMove(pseudo, 8, 3), "Xe phải có thể đi ngang theo hình thức.");
        assert(!hasMove(legal, 8, 3), "Nước đi mở đường Xe Đen chiếu Tướng phải bị loại.");
        return "Nước đi tự chiếu bị loại khỏi danh sách hợp lệ";
    }));

    results.push(runOne("Cho phép dùng Xe chắn đường chiếu", () => {
        const board = testPositions.blockRookCheck();
        assert(isGeneralInCheck(board, "red"), "Ban đầu Tướng Đỏ phải đang bị chiếu.");
        const legal = getLegalMoves(board, 7, 2);
        assert(hasMove(legal, 7, 4), "Xe Đỏ phải được đi vào cột 4 để chắn đòn chiếu.");
        return "Nước chắn hợp lệ giúp Tướng thoát chiếu";
    }));

    // --------------------------------------------------------
    // D. CHIẾU BÍ VÀ KHỐN BÍ
    // --------------------------------------------------------

    results.push(runOne("Nhận diện chiếu bí", () => {
        const board = testPositions.checkmate();
        const status = getGameStatus(board, "black");
        assert(status.isCheck, "Tướng Đen phải đang bị chiếu.");
        assert(status.isGameOver, "Ván cờ phải kết thúc.");
        assert(status.isCheckmate, "Phải nhận diện là chiếu bí.");
        assert(status.winner === "red", "Đỏ phải là bên thắng.");
        assert(status.legalMoveCount === 0, "Đen không được còn nước đi hợp lệ.");
        return "Bị chiếu + không còn nước đi hợp lệ; Đỏ thắng";
    }));

    results.push(runOne("Nhận diện hết nước đi khi không bị chiếu", () => {
        const board = testPositions.noLegalMoves();
        const status = getGameStatus(board, "black");
        assert(!status.isCheck, "Tướng Đen không được đang bị chiếu.");
        assert(status.isGameOver, "Ván cờ phải kết thúc vì hết nước đi.");
        assert(status.isNoLegalMoveLoss, "Phải nhận diện trạng thái hết nước đi.");
        assert(status.winner === "red", "Đỏ phải là bên thắng.");
        assert(status.legalMoveCount === 0, "Đen phải không còn nước đi hợp lệ.");
        return "Không bị chiếu nhưng không có nước đi; Đỏ thắng";
    }));

    // --------------------------------------------------------
    // E. QUÂN TƯỢNG VÀ TRẠNG THÁI CƠ BẢN
    // --------------------------------------------------------

    results.push(runOne("Tượng không được qua sông", () => {
        const board = testPositions.elephantRiver();
        const moves = getPseudoLegalMoves(board, 5, 2);
        assert(!moves.some(move => move.row < 5), "Tượng Đỏ không được đến hàng phía bên kia sông.");
        return "Các nước đi của Tượng Đỏ không vượt lên hàng 4 trở lên";
    }));

    results.push(runOne("Tượng không đi khi mắt bị cản", () => {
        const board = testPositions.elephantEyeBlocked();
        const moves = getPseudoLegalMoves(board, 9, 2);
        assert(!hasMove(moves, 7, 4), "Tượng không được đi đến (7,4) khi mắt (8,3) bị cản.");
        return "Mắt Tượng bị chặn tại (8,3)";
    }));

    results.push(runOne("Bàn cờ khởi đầu có đủ 32 quân và chưa kết thúc", () => {
        const board = createInitialBoard();
        const pieceCount = board.flat().filter(Boolean).length;
        const status = getGameStatus(board, "red");
        assert(pieceCount === 32, `Bàn cờ phải có 32 quân, hiện có ${pieceCount}.`);
        assert(!status.isGameOver, "Ván cờ ban đầu không được kết thúc.");
        assert(!status.isCheck, "Tướng Đỏ không được đang bị chiếu ở vị trí ban đầu.");
        assert(status.legalMoveCount > 0, "Đỏ phải có ít nhất một nước đi hợp lệ.");
        return `32 quân; Đỏ có ${status.legalMoveCount} nước đi hợp lệ`;
    }));

    const passed = results.filter(item => item.result === "PASS").length;
    const failed = results.length - passed;

    console.group("KỲ ĐẠO TRANH HÙNG – XIANGQI ENGINE TESTS");
    console.table(results);
    console.log(`Tổng: ${results.length} | PASS: ${passed} | FAIL: ${failed}`);
    console.groupEnd();

    return {
        total: results.length,
        passed,
        failed,
        results,
    };
}

// Có thể gọi trực tiếp từ Console sau khi import module:
// const report = runXiangqiTests();
