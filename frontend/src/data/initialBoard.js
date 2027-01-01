
export function createInitialBoard() {

    // Tạo bàn cờ gồm 10 hàng, mỗi hàng có 9 cột
    const board = Array.from(
        { length: 10 },
        () => Array(9).fill(null)
    );

    // Hàm tạo quân cờ
    function createPiece(type, color, label, id) {
        return {
            id,
            type,
            color,
            label
        };
    }

    // Sắp xếp các quân cờ hàng đầu
    const backRank = [
        { type: "rook", red: "俥", black: "車" },
        { type: "horse", red: "傌", black: "馬" },
        { type: "elephant", red: "相", black: "象" },
        { type: "advisor", red: "仕", black: "士" },
        { type: "general", red: "帥", black: "將" },
        { type: "advisor", red: "仕", black: "士" },
        { type: "elephant", red: "相", black: "象" },
        { type: "horse", red: "傌", black: "馬" },
        { type: "rook", red: "俥", black: "車" }
    ];

    // Quân đen ở phía trên
    backRank.forEach((piece, col) => {

        board[0][col] = createPiece(
            piece.type,
            "black",
            piece.black,
            `black-${piece.type}-${col}`
        );

    });

    // Quân đỏ ở phía dưới
    backRank.forEach((piece, col) => {

        board[9][col] = createPiece(
            piece.type,
            "red",
            piece.red,
            `red-${piece.type}-${col}`
        );

    });

    // Đặt pháo
    [1, 7].forEach((col) => {

        board[2][col] = createPiece(
            "cannon",
            "black",
            "砲",
            `black-cannon-${col}`
        );

        board[7][col] = createPiece(
            "cannon",
            "red",
            "炮",
            `red-cannon-${col}`
        );

    });

    // Đặt tốt
    [0, 2, 4, 6, 8].forEach((col) => {

        board[3][col] = createPiece(
            "soldier",
            "black",
            "卒",
            `black-soldier-${col}`
        );

        board[6][col] = createPiece(
            "soldier",
            "red",
            "兵",
            `red-soldier-${col}`
        );

    });

    return board;
}
