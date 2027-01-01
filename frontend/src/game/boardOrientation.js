// ============================================================
// HỆ TỌA ĐỘ CHUẨN (CANONICAL) <-> TỌA ĐỘ HIỂN THỊ (VIEW)
// - Canonical: row 0..9 (0 = Đen phía trên, 9 = Đỏ phía dưới), col 0..8
// - View: tự động lật 180° khi myColor === "black"
// ============================================================

export const BOARD_ROWS = 10;
export const BOARD_COLS = 9;

/**
 * Chuyển tọa độ logic chuẩn (row, col) sang tọa độ hiển thị trên màn hình (viewRow, viewCol).
 * Nếu myColor === "black" thì trả về (9 - row, 8 - col), ngược lại giữ nguyên (row, col).
 */
export function toViewCoord(row, col, myColor) {
    if (myColor === "black") {
        return {
            row: BOARD_ROWS - 1 - row,
            col: BOARD_COLS - 1 - col
        };
    }
    return { row, col };
}

/**
 * Chuyển ngược tọa độ hiển thị trên màn hình (viewRow, viewCol)
 * về tọa độ logic chuẩn (row, col) trước khi validate và gửi lên server.
 */
export function toBoardCoord(viewRow, viewCol, myColor) {
    if (myColor === "black") {
        return {
            row: BOARD_ROWS - 1 - viewRow,
            col: BOARD_COLS - 1 - viewCol
        };
    }
    return { row: viewRow, col: viewCol };
}

/**
 * Xác định góc xoay chữ Hán trên quân cờ:
 * - Quân của người chơi hiện tại (pieceColor === myColor) -> rotate(0deg)
 * - Quân của đối thủ (pieceColor !== myColor) -> rotate(180deg)
 */
export function getPieceRotation(pieceColor, myColor) {
    const perspective = myColor === "black" ? "black" : "red";
    return pieceColor === perspective ? "rotate(0deg)" : "rotate(180deg)";
}
