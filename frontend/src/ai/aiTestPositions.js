
/*
 * KỲ ĐẠO TRANH HÙNG
 * BÀI 08.8 – AI TEST POSITIONS
 *
 * Các thế cờ mẫu phục vụ kiểm thử AI.
 */


// ==========================================
// 1. TẠO BÀN CỜ TRỐNG
// ==========================================

export function createEmptyBoard() {

    return Array.from(
        { length: 10 },
        () => Array(9).fill(null)
    );

}


// ==========================================
// 2. TẠO QUÂN CỜ
// ==========================================

function createPiece(id, type, color, label) {

    return {
        id,
        type,
        color,
        label
    };

}


// ==========================================
// 3. THẾ CỜ AI PHẢI GIẢI CHIẾU
// ==========================================

export function createCheckEscapePosition() {

    const board = createEmptyBoard();

    // Tướng Đen.
    board[0][4] = createPiece(
        "black-general",
        "general",
        "black",
        "將"
    );

    // Tướng Đỏ.
    board[9][4] = createPiece(
        "red-general",
        "general",
        "red",
        "帥"
    );

    // Xe Đỏ chiếu Tướng Đen.
    board[5][4] = createPiece(
        "red-rook",
        "rook",
        "red",
        "俥"
    );

    return board;

}


// ==========================================
// 4. THẾ CỜ AI CÓ CƠ HỘI CHIẾU TƯỚNG
// ==========================================

export function createCheckingMovePosition() {

    const board = createEmptyBoard();

    // Tướng Đen.
    board[0][4] = createPiece(
        "black-general",
        "general",
        "black",
        "將"
    );

    // Tướng Đỏ.
    board[9][4] = createPiece(
        "red-general",
        "general",
        "red",
        "帥"
    );

    // Tốt Đen chắn giữa hai Tướng.
    board[2][4] = createPiece(
        "black-soldier",
        "soldier",
        "black",
        "卒"
    );

    // Xe Đen có thể di chuyển ngang.
    board[4][0] = createPiece(
        "black-rook",
        "rook",
        "black",
        "車"
    );

    return board;

}
