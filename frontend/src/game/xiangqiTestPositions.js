// ============================================================
// xiangqiTestPositions.js
// Các thế cờ kiểm thử độc lập cho Game Engine Cờ Tướng.
// Tọa độ: board[row][col], 10 hàng x 9 cột.
// Hàng 0 ở phía Đen; hàng 9 ở phía Đỏ.
// ============================================================

export function createEmptyBoard() {
    return Array.from({ length: 10 }, () => Array(9).fill(null));
}

export function createPiece(type, color, row, col) {
    const labels = {
        general: color === "red" ? "帥" : "將",
        advisor: color === "red" ? "仕" : "士",
        elephant: color === "red" ? "相" : "象",
        horse: color === "red" ? "傌" : "馬",
        rook: color === "red" ? "俥" : "車",
        cannon: color === "red" ? "炮" : "砲",
        soldier: color === "red" ? "兵" : "卒",
    };

    return {
        id: `test-${color}-${type}-${row}-${col}`,
        type,
        color,
        label: labels[type] ?? type,
    };
}

export function putPiece(board, row, col, type, color) {
    if (
        !Number.isInteger(row) || row < 0 || row >= 10 ||
        !Number.isInteger(col) || col < 0 || col >= 9
    ) {
        throw new Error(`Tọa độ ngoài bàn cờ: row=${row}, col=${col}`);
    }

    if (board[row][col] !== null) {
        throw new Error(`Ô (${row}, ${col}) đã có quân cờ.`);
    }

    board[row][col] = createPiece(type, color, row, col);
    return board;
}

function position(build) {
    const board = createEmptyBoard();
    build(board);
    return board;
}

// Mỗi hàm trả về bàn cờ mới, tránh dùng chung state giữa các ca kiểm thử.
export const testPositions = {
    // Vị trí giản lược đang diễn ra, dùng kiểm tra trạng thái cơ bản.
    basicOngoing: () => {
        const board = createEmptyBoard();

        // Tướng và các quân chính ở mức tối thiểu để kiểm tra trạng thái.
        putPiece(board, 9, 4, "general", "red");
        putPiece(board, 0, 4, "general", "black");
        putPiece(board, 9, 0, "rook", "red");
        putPiece(board, 0, 8, "rook", "black");
        putPiece(board, 6, 4, "soldier", "red");
        putPiece(board, 3, 4, "soldier", "black");
        return board;
    },

    // Xe Đen chiếu Tướng Đỏ trên cùng cột.
    rookCheck: () => position(board => {
        putPiece(board, 9, 4, "general", "red");
        putPiece(board, 0, 3, "general", "black");
        putPiece(board, 5, 4, "rook", "black");
    }),

    // Pháo không có ngòi nên không chiếu được Tướng.
    cannonNoScreen: () => position(board => {
        putPiece(board, 9, 4, "general", "red");
        putPiece(board, 0, 3, "general", "black");
        putPiece(board, 5, 4, "cannon", "black");
    }),

    // Pháo có đúng một ngòi: chiếu được Tướng.
    cannonOneScreen: () => position(board => {
        putPiece(board, 9, 4, "general", "red");
        putPiece(board, 0, 3, "general", "black");
        putPiece(board, 5, 4, "cannon", "black");
        putPiece(board, 7, 4, "soldier", "red");
    }),

    // Pháo gặp hai quân phía trước; quân đầu tiên sau ngòi không phải Tướng.
    cannonTwoScreens: () => position(board => {
        putPiece(board, 9, 4, "general", "red");
        putPiece(board, 0, 3, "general", "black");
        putPiece(board, 5, 4, "cannon", "black");
        putPiece(board, 7, 4, "soldier", "red");
        putPiece(board, 8, 4, "advisor", "red");
    }),

    // Mã Đen chiếu Tướng Đỏ; chân Mã tại (8, 3) đang trống.
    horseCheck: () => position(board => {
        putPiece(board, 9, 4, "general", "red");
        putPiece(board, 0, 3, "general", "black");
        putPiece(board, 7, 3, "horse", "black");
    }),

    // Chân Mã bị chặn nên không chiếu được Tướng.
    horseLegBlocked: () => position(board => {
        putPiece(board, 9, 4, "general", "red");
        putPiece(board, 0, 3, "general", "black");
        putPiece(board, 7, 3, "horse", "black");
        putPiece(board, 8, 3, "soldier", "black");
    }),

    // Tốt Đen đã qua sông và tiến đến chiếu Tướng Đỏ.
    soldierCheck: () => position(board => {
        putPiece(board, 9, 4, "general", "red");
        putPiece(board, 0, 3, "general", "black");
        putPiece(board, 8, 4, "soldier", "black");
    }),

    // Hai Tướng cùng cột nhưng có Xe Đỏ chắn ở giữa.
    generalsBlocked: () => position(board => {
        putPiece(board, 9, 4, "general", "red");
        putPiece(board, 0, 4, "general", "black");
        putPiece(board, 5, 4, "rook", "red");
    }),

    // Hai Tướng cùng cột, không có quân chắn.
    generalsFacing: () => position(board => {
        putPiece(board, 9, 4, "general", "red");
        putPiece(board, 0, 4, "general", "black");
    }),

    // Xe Đỏ đang chắn Xe Đen. Xe Đỏ rời cột sẽ để Tướng Đỏ bị chiếu.
    selfCheckPin: () => position(board => {
        putPiece(board, 9, 4, "general", "red");
        putPiece(board, 0, 3, "general", "black");
        putPiece(board, 0, 4, "rook", "black");
        putPiece(board, 8, 4, "rook", "red");
    }),

    // Tướng Đỏ đang bị Xe Đen chiếu; Xe Đỏ có thể đi vào cột 4 để chắn.
    blockRookCheck: () => position(board => {
        putPiece(board, 9, 4, "general", "red");
        putPiece(board, 0, 3, "general", "black");
        putPiece(board, 5, 4, "rook", "black");
        putPiece(board, 7, 2, "rook", "red");
    }),

    // Chiếu bí kiểm thử: Xe Đen không có nước thoát an toàn.
    // Ba Xe Đỏ khống chế ba ô đi cơ bản của Tướng Đen trong cung.
    checkmate: () => position(board => {
        putPiece(board, 9, 3, "general", "red");
        putPiece(board, 0, 4, "general", "black");
        putPiece(board, 5, 4, "rook", "red");
        putPiece(board, 0, 0, "rook", "red");
        putPiece(board, 0, 8, "rook", "red");
    }),

    // Khốn bí kiểm thử: Tướng Đen không bị chiếu nhưng toàn bộ quân Đen
    // đều bị khóa, không còn nước đi hợp lệ.
    noLegalMoves: () => position(board => {
        putPiece(board, 9, 3, "general", "red");
        putPiece(board, 0, 4, "general", "black");

        putPiece(board, 0, 3, "advisor", "black");
        putPiece(board, 0, 5, "advisor", "black");
        putPiece(board, 1, 3, "advisor", "black");
        putPiece(board, 1, 5, "advisor", "black");
        putPiece(board, 2, 4, "advisor", "black");
        putPiece(board, 1, 4, "soldier", "black");

        putPiece(board, 5, 4, "rook", "red");
    }),

    // Tượng Đỏ không được qua sông; từ hàng 5 không được đi lên hàng 3.
    elephantRiver: () => position(board => {
        putPiece(board, 9, 4, "general", "red");
        putPiece(board, 0, 3, "general", "black");
        putPiece(board, 5, 2, "elephant", "red");
    }),

    // Tượng Đỏ bị chặn mắt tại (8, 3), không thể đến (7, 4).
    elephantEyeBlocked: () => position(board => {
        putPiece(board, 9, 4, "general", "red");
        putPiece(board, 0, 3, "general", "black");
        putPiece(board, 9, 2, "elephant", "red");
        putPiece(board, 8, 3, "soldier", "red");
    }),
};
