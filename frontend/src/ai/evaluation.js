
/*
 * KỲ ĐẠO TRANH HÙNG
 * BÀI 08.2 – EVALUATION FUNCTION
 *
 * Nhiệm vụ:
 * 1. Tính giá trị quân cờ.
 * 2. Đánh giá vị trí quân cờ.
 * 3. Đánh giá toàn bộ bàn cờ.
 *
 * Quy ước:
 * Điểm dương: có lợi cho bên được đánh giá.
 * Điểm âm: bất lợi cho bên được đánh giá.
 */

// ==========================================
// 1. GIÁ TRỊ CƠ BẢN CỦA CÁC QUÂN CỜ
// ==========================================

export const PIECE_VALUES = {
    general: 10000,
    rook: 900,
    cannon: 450,
    horse: 400,
    elephant: 200,
    advisor: 200,
    soldier: 100
};

// Điểm cực lớn để biểu diễn trường hợp mất Tướng.
export const MATE_SCORE = 1000000;


// ==========================================
// 2. CHUẨN HÓA MÀU QUÂN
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
// 3. CHUẨN HÓA LOẠI QUÂN
// ==========================================

export function normalizePieceType(type) {
    const value = String(type ?? "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d");

    const aliases = {
        rook: "rook",
        chariot: "rook",
        xe: "rook",

        horse: "horse",
        knight: "horse",
        ma: "horse",

        cannon: "cannon",
        pao: "cannon",
        phao: "cannon",

        elephant: "elephant",
        bishop: "elephant",

        advisor: "advisor",
        guard: "advisor",
        si: "advisor",

        general: "general",
        king: "general",

        soldier: "soldier",
        pawn: "soldier",
        tot: "soldier"
    };

    return aliases[value] ?? null;
}


// ==========================================
// 4. LẤY GIÁ TRỊ QUÂN CỜ
// ==========================================

export function getPieceValue(piece) {
    if (!piece) {
        return 0;
    }

    const type = normalizePieceType(piece.type);

    if (!type) {
        return 0;
    }

    return PIECE_VALUES[type];
}


// ==========================================
// 5. ĐÁNH GIÁ VỊ TRÍ QUÂN CỜ
// ==========================================

export function getPositionBonus(piece, row, col) {
    if (!piece) {
        return 0;
    }

    const type = normalizePieceType(piece.type);
    const color = normalizeColor(piece.color);

    if (!type || !color) {
        return 0;
    }

    // ------------------------------
    // TỐT
    // ------------------------------

    if (type === "soldier") {
        // Đỏ tiến lên phía trên bàn cờ.
        // Đen tiến xuống phía dưới bàn cờ.

        const advancement =
            color === "red"
                ? 9 - row
                : row;

        // Xác định Tốt đã qua sông chưa.
        const crossedRiver =
            color === "red"
                ? row <= 4
                : row >= 5;

        // Tốt càng tiến sâu càng được thưởng điểm.
        const advancementBonus = advancement * 5;

        // Tốt qua sông được thưởng thêm.
        const riverBonus = crossedRiver ? 30 : 0;

        // Tốt gần trung tâm được thưởng nhẹ.
        const centerBonus =
            (4 - Math.abs(4 - col)) * 2;

        return (
            advancementBonus +
            riverBonus +
            centerBonus
        );
    }


    // ------------------------------
    // MÃ
    // ------------------------------

    if (type === "horse") {
        const centerBonus =
            (4 - Math.abs(4 - col)) * 4;

        const rowBonus = Math.max(
            0,
            4.5 - Math.abs(row - 4.5)
        ) * 2;

        return centerBonus + rowBonus;
    }


    // ------------------------------
    // PHÁO
    // ------------------------------

    if (type === "cannon") {
        const centerBonus =
            (4 - Math.abs(4 - col)) * 2;

        return centerBonus;
    }


    // ------------------------------
    // TƯỚNG
    // ------------------------------

    if (type === "general") {
        const insidePalace =
            col >= 3 &&
            col <= 5 &&
            (
                color === "red"
                    ? row >= 7 && row <= 9
                    : row >= 0 && row <= 2
            );

        return insidePalace ? 20 : 0;
    }


    // Các quân còn lại chưa cộng điểm vị trí.
    return 0;
}


// ==========================================
// 6. ĐÁNH GIÁ TOÀN BỘ BÀN CỜ
// ==========================================

export function evaluateBoard(board, perspectiveColor = "black") {
    if (
        !Array.isArray(board) ||
        board.length !== 10 ||
        board.some(
            row => !Array.isArray(row) || row.length !== 9
        )
    ) {
        throw new Error(
            "Bàn cờ không hợp lệ. Yêu cầu mảng 10 hàng x 9 cột."
        );
    }

    const perspective = normalizeColor(perspectiveColor);

    if (!perspective) {
        throw new Error(
            "Màu đánh giá không hợp lệ. Hãy sử dụng red hoặc black."
        );
    }

    const opponent =
        perspective === "red" ? "black" : "red";

    let totalScore = 0;

    const generalFound = {
        red: false,
        black: false
    };

    // Duyệt toàn bộ 10 hàng và 9 cột.
    for (let row = 0; row < 10; row++) {
        for (let col = 0; col < 9; col++) {
            const piece = board[row][col];

            // Bỏ qua giao điểm trống.
            if (!piece) {
                continue;
            }

            const color = normalizeColor(piece.color);

            // Bỏ qua quân không xác định được màu.
            if (!color) {
                continue;
            }

            const type = normalizePieceType(piece.type);

            // Ghi nhận vị trí Tướng.
            if (type === "general") {
                generalFound[color] = true;
            }

            // Lấy giá trị quân.
            const materialScore = getPieceValue(piece);

            // Lấy điểm thưởng vị trí.
            const positionScore = getPositionBonus(
                piece,
                row,
                col
            );

            // Tổng điểm của quân.
            const pieceScore =
                materialScore + positionScore;

            // Quân mình cộng điểm, quân đối phương trừ điểm.
            if (color === perspective) {
                totalScore += pieceScore;
            } else {
                totalScore -= pieceScore;
            }
        }
    }

    // Xử lý trường hợp một bên không còn Tướng.
    if (!generalFound[perspective]) {
        return -MATE_SCORE;
    }

    if (!generalFound[opponent]) {
        return MATE_SCORE;
    }

    return totalScore;
}
