
/*
 * KỲ ĐẠO TRANH HÙNG
 * BÀI 09 – GAME STORAGE
 *
 * Chức năng:
 * 1. Lưu ván cờ vào localStorage.
 * 2. Đọc ván cờ đã lưu.
 * 3. Kiểm tra dữ liệu bản lưu.
 * 4. Xóa bản lưu.
 * 5. Phân biệt chế độ đấu AI và đối kháng.
 */

const SAVE_VERSION = 1;

const SAVE_KEY_PREFIX = "KY_DAO_TRANH_HUNG_SAVE";

const VALID_COLORS = ["red", "black"];

const VALID_DIFFICULTIES = [
    "easy",
    "medium",
    "hard"
];


// ==========================================
// 1. TẠO KEY THEO CHẾ ĐỘ CHƠI
// ==========================================

function getSaveKey(isComputer) {

    const mode = isComputer
        ? "computer"
        : "local";

    return `${SAVE_KEY_PREFIX}_${mode}`;

}


// ==========================================
// 2. KIỂM TRA CẤU TRÚC BÀN CỜ
// ==========================================

function isValidBoard(board) {

    if (
        !Array.isArray(board) ||
        board.length !== 10
    ) {
        return false;
    }

    for (const row of board) {

        if (
            !Array.isArray(row) ||
            row.length !== 9
        ) {
            return false;
        }

        for (const piece of row) {

            if (piece === null) {
                continue;
            }

            if (
                typeof piece !== "object" ||
                typeof piece.type !== "string" ||
                !VALID_COLORS.includes(piece.color)
            ) {
                return false;
            }

        }

    }

    return true;

}


// ==========================================
// 3. KIỂM TRA LƯỢT CHƠI
// ==========================================

function isValidTurn(turn) {

    return VALID_COLORS.includes(turn);

}


// ==========================================
// 4. KIỂM TRA NƯỚC ĐI GẦN NHẤT
// ==========================================

function isValidPosition(position) {

    return (
        position &&
        Number.isInteger(position.row) &&
        Number.isInteger(position.col) &&
        position.row >= 0 &&
        position.row < 10 &&
        position.col >= 0 &&
        position.col < 9
    );

}


function validateLastMove(lastMove) {

    if (lastMove === null) {
        return true;
    }

    return (
        lastMove &&
        isValidPosition(lastMove.from) &&
        isValidPosition(lastMove.to)
    );

}


// ==========================================
// 5. LƯU VÁN CỜ
// ==========================================

export function saveGame(gameState, isComputer = false) {

    try {

        if (typeof window === "undefined") {

            return {
                ok: false,
                message: "Không thể truy cập trình duyệt."
            };

        }


        // Kiểm tra bàn cờ.

        if (!isValidBoard(gameState.board)) {

            return {
                ok: false,
                message: "Dữ liệu bàn cờ không hợp lệ."
            };

        }


        // Kiểm tra lượt chơi.

        if (!isValidTurn(gameState.turn)) {

            return {
                ok: false,
                message: "Dữ liệu lượt chơi không hợp lệ."
            };

        }


        // Kiểm tra lịch sử.

        if (!Array.isArray(gameState.moveHistory)) {

            return {
                ok: false,
                message: "Dữ liệu lịch sử không hợp lệ."
            };

        }


        // Kiểm tra độ khó.

        const aiDifficulty =
            VALID_DIFFICULTIES.includes(gameState.aiDifficulty)
                ? gameState.aiDifficulty
                : "medium";


        // Tạo dữ liệu lưu.

        const saveData = {

            version: SAVE_VERSION,

            mode: isComputer
                ? "computer"
                : "local",

            savedAt: new Date().toISOString(),

            board: gameState.board,

            turn: gameState.turn,

            lastMove: gameState.lastMove ?? null,

            moveHistory: gameState.moveHistory,

            aiDifficulty

        };


        // Kiểm tra nước đi gần nhất.

        if (!validateLastMove(saveData.lastMove)) {

            return {
                ok: false,
                message: "Dữ liệu nước đi gần nhất không hợp lệ."
            };

        }


        // Chuyển dữ liệu thành JSON.

        const jsonData = JSON.stringify(saveData);


        // Lưu vào localStorage.

        localStorage.setItem(
            getSaveKey(isComputer),
            jsonData
        );


        return {
            ok: true,
            savedAt: saveData.savedAt,
            message: "Lưu ván cờ thành công."
        };


    } catch (error) {

        console.error(
            "Lỗi lưu ván cờ:",
            error
        );

        return {
            ok: false,
            message: "Không thể lưu ván cờ vào trình duyệt."
        };

    }

}


// ==========================================
// 6. TẢI VÁN CỜ
// ==========================================

export function loadGame(isComputer = false) {

    try {

        if (typeof window === "undefined") {

            return {
                ok: false,
                message: "Không thể truy cập trình duyệt."
            };

        }


        const jsonData = localStorage.getItem(
            getSaveKey(isComputer)
        );


        if (!jsonData) {

            return {
                ok: false,
                message: "Không tìm thấy ván cờ đã lưu."
            };

        }


        // Chuyển JSON thành Object.

        const saveData = JSON.parse(jsonData);


        // --------------------------------------
        // KIỂM TRA PHIÊN BẢN DỮ LIỆU
        // --------------------------------------

        if (saveData.version !== SAVE_VERSION) {

            return {
                ok: false,
                message: "Phiên bản dữ liệu lưu không được hỗ trợ."
            };

        }


        // --------------------------------------
        // KIỂM TRA CHẾ ĐỘ
        // --------------------------------------

        const expectedMode = isComputer
            ? "computer"
            : "local";

        if (saveData.mode !== expectedMode) {

            return {
                ok: false,
                message: "Bản lưu không thuộc chế độ chơi hiện tại."
            };

        }


        // --------------------------------------
        // KIỂM TRA BÀN CỜ
        // --------------------------------------

        if (!isValidBoard(saveData.board)) {

            return {
                ok: false,
                message: "Dữ liệu bàn cờ đã lưu không hợp lệ."
            };

        }


        // --------------------------------------
        // KIỂM TRA LƯỢT CHƠI
        // --------------------------------------

        if (!isValidTurn(saveData.turn)) {

            return {
                ok: false,
                message: "Dữ liệu lượt chơi không hợp lệ."
            };

        }


        // --------------------------------------
        // KIỂM TRA LỊCH SỬ
        // --------------------------------------

        if (!Array.isArray(saveData.moveHistory)) {

            return {
                ok: false,
                message: "Dữ liệu lịch sử không hợp lệ."
            };

        }


        // --------------------------------------
        // KIỂM TRA NƯỚC ĐI GẦN NHẤT
        // --------------------------------------

        if (!validateLastMove(saveData.lastMove)) {

            return {
                ok: false,
                message: "Dữ liệu nước đi gần nhất không hợp lệ."
            };

        }


        // --------------------------------------
        // CHUẨN HÓA ĐỘ KHÓ AI
        // --------------------------------------

        if (
            !VALID_DIFFICULTIES.includes(
                saveData.aiDifficulty
            )
        ) {

            saveData.aiDifficulty = "medium";

        }


        return {

            ok: true,

            data: {

                board: saveData.board,

                turn: saveData.turn,

                lastMove: saveData.lastMove,

                moveHistory: saveData.moveHistory,

                aiDifficulty: saveData.aiDifficulty,

                savedAt: saveData.savedAt

            },

            message: "Tải ván cờ thành công."

        };


    } catch (error) {

        console.error(
            "Lỗi tải ván cờ:",
            error
        );

        return {
            ok: false,
            message: "Dữ liệu lưu bị lỗi hoặc không thể đọc."
        };

    }

}


// ==========================================
// 7. KIỂM TRA CÓ BẢN LƯU HAY KHÔNG
// ==========================================

export function hasSavedGame(isComputer = false) {

    const result = loadGame(isComputer);

    return result.ok;

}


// ==========================================
// 8. XÓA BẢN LƯU
// ==========================================

export function deleteSavedGame(isComputer = false) {

    try {

        if (typeof window === "undefined") {
            return false;
        }

        localStorage.removeItem(
            getSaveKey(isComputer)
        );

        return true;

    } catch (error) {

        console.error(
            "Lỗi xóa bản lưu:",
            error
        );

        return false;

    }

}
