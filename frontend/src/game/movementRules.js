
// ============================================================
// movementRules.js
// GAME ENGINE - LUẬT DI CHUYỂN VÀ KIỂM TRA NƯỚC ĐI HỢP LỆ
// Bàn cờ: 10 hàng x 9 cột
// Đỏ ở phía dưới, Đen ở phía trên
// ============================================================

// ============================================================
// 1. KIỂM TRA TỌA ĐỘ
// ============================================================

export function isInsideBoard(row, col) {
    return (
        Number.isInteger(row) &&
        Number.isInteger(col) &&
        row >= 0 &&
        row < 10 &&
        col >= 0 &&
        col < 9
    );
}

// ============================================================
// 2. KIỂM TRA PHẠM VI CUNG TƯỚNG
// ============================================================

export function isInsidePalace(row, col, color) {
    if (col < 3 || col > 5) {
        return false;
    }

    if (color === "red") {
        return row >= 7 && row <= 9;
    }

    if (color === "black") {
        return row >= 0 && row <= 2;
    }

    return false;
}

// ============================================================
// 3. KIỂM TRA QUÂN CÓ THỂ ĐI ĐẾN Ô ĐÍCH
// ============================================================

function canLand(board, piece, row, col) {
    if (!isInsideBoard(row, col)) {
        return false;
    }

    const targetPiece = board[row][col];

    // Ô trống: có thể đi đến.
    if (!targetPiece) {
        return true;
    }

    // Không được ăn quân cùng màu.
    if (targetPiece.color === piece.color) {
        return false;
    }

    // Không cho phép ăn trực tiếp Tướng.
    if (targetPiece.type === "general") {
        return false;
    }

    return true;
}

// ============================================================
// 4. QUÂN XE
// ============================================================

function getRookMoves(board, row, col, piece) {
    const moves = [];

    const directions = [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
    ];

    for (const [dRow, dCol] of directions) {
        let targetRow = row + dRow;
        let targetCol = col + dCol;

        while (isInsideBoard(targetRow, targetCol)) {
            const targetPiece = board[targetRow][targetCol];

            if (!targetPiece) {
                moves.push({
                    row: targetRow,
                    col: targetCol,
                });
            } else {
                if (canLand(board, piece, targetRow, targetCol)) {
                    moves.push({
                        row: targetRow,
                        col: targetCol,
                    });
                }

                // Gặp quân cờ thì dừng.
                break;
            }

            targetRow += dRow;
            targetCol += dCol;
        }
    }

    return moves;
}

// ============================================================
// 5. QUÂN MÃ
// ============================================================

function getHorseMoves(board, row, col, piece) {
    const moves = [];

    const directions = [
        [-2, -1],
        [-2, 1],
        [2, -1],
        [2, 1],
        [-1, -2],
        [1, -2],
        [-1, 2],
        [1, 2],
    ];

    for (const [dRow, dCol] of directions) {
        const targetRow = row + dRow;
        const targetCol = col + dCol;

        // Kiểm tra ô đích trước khi truy cập bàn cờ.
        if (!isInsideBoard(targetRow, targetCol)) {
            continue;
        }

        // Xác định vị trí chân Mã.
        let legRow;
        let legCol;

        if (Math.abs(dRow) === 2) {
            legRow = row + dRow / 2;
            legCol = col;
        } else {
            legRow = row;
            legCol = col + dCol / 2;
        }

        if (!isInsideBoard(legRow, legCol)) {
            continue;
        }

        // Chân Mã bị cản.
        if (board[legRow][legCol] !== null &&
            board[legRow][legCol] !== undefined) {
            continue;
        }

        if (canLand(board, piece, targetRow, targetCol)) {
            moves.push({
                row: targetRow,
                col: targetCol,
            });
        }
    }

    return moves;
}

// ============================================================
// 6. QUÂN PHÁO
// ============================================================

function getCannonMoves(board, row, col, piece) {
    const moves = [];

    const directions = [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
    ];

    for (const [dRow, dCol] of directions) {
        let targetRow = row + dRow;
        let targetCol = col + dCol;

        let hasScreen = false;

        while (isInsideBoard(targetRow, targetCol)) {
            const targetPiece = board[targetRow][targetCol];

            // Chưa gặp ngòi.
            if (!hasScreen) {
                if (!targetPiece) {
                    // Pháo được đi qua ô trống.
                    moves.push({
                        row: targetRow,
                        col: targetCol,
                    });
                } else {
                    // Gặp quân đầu tiên: tạo ngòi.
                    hasScreen = true;
                }
            } else {
                // Đã có ngòi, tìm quân đầu tiên phía sau.
                if (targetPiece) {
                    if (canLand(board, piece, targetRow, targetCol)) {
                        moves.push({
                            row: targetRow,
                            col: targetCol,
                        });
                    }

                    // Dừng sau quân đầu tiên phía sau ngòi.
                    break;
                }
            }

            targetRow += dRow;
            targetCol += dCol;
        }
    }

    return moves;
}

// ============================================================
// 7. QUÂN TƯỢNG
// ============================================================

function getElephantMoves(board, row, col, piece) {
    const moves = [];

    const directions = [
        [-2, -2],
        [-2, 2],
        [2, -2],
        [2, 2],
    ];

    for (const [dRow, dCol] of directions) {
        const targetRow = row + dRow;
        const targetCol = col + dCol;

        const eyeRow = row + dRow / 2;
        const eyeCol = col + dCol / 2;

        // Kiểm tra ô đích.
        if (!isInsideBoard(targetRow, targetCol)) {
            continue;
        }

        // Kiểm tra mắt Tượng.
        if (!isInsideBoard(eyeRow, eyeCol)) {
            continue;
        }

        // Tượng Đỏ không được qua sông.
        if (piece.color === "red" && targetRow < 5) {
            continue;
        }

        // Tượng Đen không được qua sông.
        if (piece.color === "black" && targetRow > 4) {
            continue;
        }

        // Mắt Tượng bị cản.
        if (board[eyeRow][eyeCol] !== null &&
            board[eyeRow][eyeCol] !== undefined) {
            continue;
        }

        if (canLand(board, piece, targetRow, targetCol)) {
            moves.push({
                row: targetRow,
                col: targetCol,
            });
        }
    }

    return moves;
}

// ============================================================
// 8. QUÂN SĨ
// ============================================================

function getAdvisorMoves(board, row, col, piece) {
    const moves = [];

    const directions = [
        [-1, -1],
        [-1, 1],
        [1, -1],
        [1, 1],
    ];

    for (const [dRow, dCol] of directions) {
        const targetRow = row + dRow;
        const targetCol = col + dCol;

        if (!isInsideBoard(targetRow, targetCol)) {
            continue;
        }

        if (!isInsidePalace(targetRow, targetCol, piece.color)) {
            continue;
        }

        if (canLand(board, piece, targetRow, targetCol)) {
            moves.push({
                row: targetRow,
                col: targetCol,
            });
        }
    }

    return moves;
}

// ============================================================
// 9. QUÂN TƯỚNG
// ============================================================

function getGeneralMoves(board, row, col, piece) {
    const moves = [];

    const directions = [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
    ];

    for (const [dRow, dCol] of directions) {
        const targetRow = row + dRow;
        const targetCol = col + dCol;

        if (!isInsideBoard(targetRow, targetCol)) {
            continue;
        }

        if (!isInsidePalace(targetRow, targetCol, piece.color)) {
            continue;
        }

        if (canLand(board, piece, targetRow, targetCol)) {
            moves.push({
                row: targetRow,
                col: targetCol,
            });
        }
    }

    return moves;
}

// ============================================================
// 10. QUÂN TỐT
// ============================================================

function getSoldierMoves(board, row, col, piece) {
    const moves = [];

    // Đỏ đi lên trên, Đen đi xuống dưới.
    const forward = piece.color === "red" ? -1 : 1;

    // Đi về phía trước.
    const forwardRow = row + forward;

    if (
        isInsideBoard(forwardRow, col) &&
        canLand(board, piece, forwardRow, col)
    ) {
        moves.push({
            row: forwardRow,
            col,
        });
    }

    // Kiểm tra quân đã qua sông chưa.
    const hasCrossedRiver =
        (piece.color === "red" && row <= 4) ||
        (piece.color === "black" && row >= 5);

    if (hasCrossedRiver) {
        const sideDirections = [-1, 1];

        for (const dCol of sideDirections) {
            const targetCol = col + dCol;

            if (
                isInsideBoard(row, targetCol) &&
                canLand(board, piece, row, targetCol)
            ) {
                moves.push({
                    row,
                    col: targetCol,
                });
            }
        }
    }

    return moves;
}

// ============================================================
// 11. TỔNG HỢP NƯỚC ĐI CƠ BẢN
// PSEUDO-LEGAL MOVES
// ============================================================

export function getPseudoLegalMoves(board, row, col) {
    if (!Array.isArray(board) || !isInsideBoard(row, col)) {
        return [];
    }

    const piece = board[row]?.[col];

    if (!piece) {
        return [];
    }

    switch (piece.type) {
        case "rook":
            return getRookMoves(board, row, col, piece);

        case "horse":
            return getHorseMoves(board, row, col, piece);

        case "cannon":
            return getCannonMoves(board, row, col, piece);

        case "elephant":
            return getElephantMoves(board, row, col, piece);

        case "advisor":
            return getAdvisorMoves(board, row, col, piece);

        case "general":
            return getGeneralMoves(board, row, col, piece);

        case "soldier":
            return getSoldierMoves(board, row, col, piece);

        default:
            return [];
    }
}

// ============================================================
// 12. TÌM VỊ TRÍ TƯỚNG
// ============================================================

export function findGeneralPosition(board, color) {
    if (!Array.isArray(board)) {
        return null;
    }

    for (let row = 0; row < 10; row++) {
        for (let col = 0; col < 9; col++) {
            const piece = board[row]?.[col];

            if (
                piece &&
                piece.type === "general" &&
                piece.color === color
            ) {
                return { row, col };
            }
        }
    }

    return null;
}

// ============================================================
// 13. KIỂM TRA HAI TƯỚNG ĐỐI MẶT
// ============================================================

export function areGeneralsFacing(board) {
    const redGeneral = findGeneralPosition(board, "red");
    const blackGeneral = findGeneralPosition(board, "black");

    if (!redGeneral || !blackGeneral) {
        return false;
    }

    // Hai Tướng phải nằm cùng cột.
    if (redGeneral.col !== blackGeneral.col) {
        return false;
    }

    const startRow = Math.min(redGeneral.row, blackGeneral.row);
    const endRow = Math.max(redGeneral.row, blackGeneral.row);

    // Kiểm tra có quân nào ở giữa hai Tướng hay không.
    for (let row = startRow + 1; row < endRow; row++) {
        if (board[row][redGeneral.col]) {
            return false;
        }
    }

    // Không có quân chắn: hai Tướng đang đối mặt.
    return true;
}

// ============================================================
// 14. KIỂM TRA MỘT Ô CÓ BỊ QUÂN ĐỐI PHƯƠNG TẤN CÔNG
// ============================================================

export function isSquareAttacked(
    board,
    row,
    col,
    attackingColor
) {
    if (!Array.isArray(board) || !isInsideBoard(row, col)) {
        return false;
    }

    if (attackingColor !== "red" && attackingColor !== "black") {
        return false;
    }

    const defendingColor =
        attackingColor === "red" ? "black" : "red";

    // Tạo bản sao để không thay đổi bàn cờ thật.
    const attackBoard = board.map(currentRow => [...currentRow]);

    /*
     * Đặt một quân giả khác Tướng vào ô cần kiểm tra.
     *
     * Lý do:
     * Hàm canLand() không cho ăn trực tiếp quân General.
     * Vì vậy cần thay Tướng bằng một quân giả của phe phòng thủ
     * để các hàm di chuyển có thể nhận diện ô này là mục tiêu.
     *
     * Cách này vẫn giữ nguyên quy tắc quân cản và ngòi Pháo.
     */
    attackBoard[row][col] = {
        id: "__attack_target__",
        type: "soldier",
        color: defendingColor,
        label: "",
    };

    // Duyệt toàn bộ bàn cờ để tìm quân của phe tấn công.
    for (let sourceRow = 0; sourceRow < 10; sourceRow++) {
        for (let sourceCol = 0; sourceCol < 9; sourceCol++) {
            const piece = board[sourceRow]?.[sourceCol];

            if (!piece || piece.color !== attackingColor) {
                continue;
            }

            const attackMoves = getPseudoLegalMoves(
                attackBoard,
                sourceRow,
                sourceCol
            );

            const attacksTarget = attackMoves.some(
                move =>
                    move.row === row &&
                    move.col === col
            );

            if (attacksTarget) {
                return true;
            }
        }
    }

    return false;
}

// ============================================================
// 15. KIỂM TRA TƯỚNG CÓ ĐANG BỊ CHIẾU KHÔNG
// ============================================================

export function isGeneralInCheck(board, color) {
    const generalPosition = findGeneralPosition(board, color);

    // Không tìm thấy Tướng: trạng thái không hợp lệ.
    if (!generalPosition) {
        return true;
    }

    const opponentColor =
        color === "red" ? "black" : "red";

    /*
     * Hai Tướng cùng cột và không có quân chắn:
     * xem như Tướng đang bị chiếu.
     */
    if (areGeneralsFacing(board)) {
        return true;
    }

    // Kiểm tra các quân đối phương có tấn công vị trí Tướng không.
    return isSquareAttacked(
        board,
        generalPosition.row,
        generalPosition.col,
        opponentColor
    );
}

// ============================================================
// 16. MÔ PHỎNG MỘT NƯỚC ĐI
// ============================================================

function simulateMove(board, fromRow, fromCol, toRow, toCol) {
    const nextBoard = board.map(currentRow => [...currentRow]);

    const movingPiece = nextBoard[fromRow][fromCol];

    nextBoard[toRow][toCol] = movingPiece;
    nextBoard[fromRow][fromCol] = null;

    return nextBoard;
}

// ============================================================
// 17. KIỂM TRA NƯỚC ĐI HỢP LỆ
// LEGAL MOVES
// ============================================================

export function getLegalMoves(board, row, col) {
    if (!Array.isArray(board) || !isInsideBoard(row, col)) {
        return [];
    }

    const piece = board[row]?.[col];

    if (!piece) {
        return [];
    }

    // Lấy danh sách nước đi đúng hình thức di chuyển.
    const pseudoMoves = getPseudoLegalMoves(board, row, col);

    // Lọc những nước khiến Tướng của mình bị chiếu.
    return pseudoMoves.filter(move => {
        if (!isInsideBoard(move.row, move.col)) {
            return false;
        }

        const targetPiece = board[move.row]?.[move.col];

        // Không ăn Tướng và không ăn quân cùng màu.
        if (
            targetPiece &&
            (
                targetPiece.color === piece.color ||
                targetPiece.type === "general"
            )
        ) {
            return false;
        }

        // Mô phỏng nước đi.
        const simulatedBoard = simulateMove(
            board,
            row,
            col,
            move.row,
            move.col
        );

        // Chỉ chấp nhận nếu Tướng của mình không bị chiếu.
        return !isGeneralInCheck(simulatedBoard, piece.color);
    });
}

// ============================================================
// 18. LẤY TOÀN BỘ NƯỚC ĐI HỢP LỆ CỦA MỘT PHE
// ============================================================

export function getAllLegalMoves(board, color) {
    const allMoves = [];

    if (color !== "red" && color !== "black") {
        return allMoves;
    }

    for (let row = 0; row < 10; row++) {
        for (let col = 0; col < 9; col++) {
            const piece = board[row]?.[col];

            if (!piece || piece.color !== color) {
                continue;
            }

            const legalMoves = getLegalMoves(board, row, col);

            for (const move of legalMoves) {
                allMoves.push({
                    from: { row, col },
                    to: {
                        row: move.row,
                        col: move.col,
                    },
                    piece,
                });
            }
        }
    }

    return allMoves;
}

// ============================================================
// 19. KIỂM TRA TRẠNG THÁI VÁN CỜ
// ============================================================

export function getGameStatus(board, sideToMove) {
    const isCheck = isGeneralInCheck(board, sideToMove);

    const legalMoves = getAllLegalMoves(board, sideToMove);

    const hasLegalMoves = legalMoves.length > 0;
    const isGameOver = !hasLegalMoves;

    const winner = isGameOver
        ? sideToMove === "red" ? "black" : "red"
        : null;

    let status = "playing";

    if (isGameOver && isCheck) {
        status = "checkmate";
    } else if (isGameOver) {
        status = "no-legal-moves";
    } else if (isCheck) {
        status = "check";
    }

    return {
        status,
        isCheck,
        hasLegalMoves,
        isGameOver,
        isCheckmate: status === "checkmate",
        isNoLegalMoveLoss: status === "no-legal-moves",
        winner,
        legalMoveCount: legalMoves.length,
        legalMoves,
    };
}
