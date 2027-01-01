import {
    saveGame,
    loadGame,
    deleteSavedGame,
    hasSavedGame as checkSavedGameExists
} from "../game/gameStorage";
import { createSavedGame } from "../services/savedGameService";

import {
    useState,
    useEffect,
    useMemo,
    useCallback,
    useRef
} from "react";

import { createInitialBoard } from "../data/initialBoard";

import {
    getPseudoLegalMoves,
    getLegalMoves,
    getGameStatus
} from "../game/movementRules";

import {
    findBestMoveAlphaBeta
} from "../ai/alphaBeta";

import {
    AI_DIFFICULTIES,
    DEFAULT_AI_DIFFICULTY
} from "../ai/aiConfig";

import ChessSquare from "./ChessSquare";

import PlayerInfo from "./PlayerInfo";


// ========================================
// 1. CẤU HÌNH AI
// ========================================

// Thời gian chờ trước khi AI thực hiện nước đi.
// Giúp người chơi nhìn thấy thông báo AI đang suy nghĩ.

const AI_THINKING_DELAY = 350;


// ========================================
// 2. HÀM HỖ TRỢ
// ========================================

// Chuyển tọa độ bàn cờ thành ký hiệu.
// Ví dụ: row 9, col 0 => A1.

function getCoordinate(row, col) {

    const columns = "ABCDEFGHI";

    return `${columns[col]}${10 - row}`;

}


// Chuyển màu quân thành tên hiển thị.

function getSideName(color) {

    return color === "red" ? "Đỏ" : "Đen";

}


// ========================================
// 3. COMPONENT CHESS BOARD
// ========================================

function ChessBoard({ isComputer = false }) {


    // ========================================
    // 3.1. QUẢN LÝ TRẠNG THÁI BÀN CỜ
    // ========================================

    // Khởi tạo bàn cờ 10 hàng x 9 cột.

    const [board, setBoard] = useState(
        () => createInitialBoard()
    );


    // Đỏ đi trước.

    const [turn, setTurn] = useState("red");


    // Vị trí quân cờ đang được chọn.

    const [selected, setSelected] = useState(null);


    // Lưu nước đi gần nhất.

    const [lastMove, setLastMove] = useState(null);


    // Lưu lịch sử di chuyển.

    const [moveHistory, setMoveHistory] = useState([]);

    // Stack snapshot bàn cờ để hỗ trợ Đi lại (Undo) không giới hạn (BAN-32, BAN-38)
    const [undoStack, setUndoStack] = useState([]);

    // ========================================
    // QUẢN LÝ LỊCH SỬ NƯỚC ĐI
    // ========================================

    // Tham chiếu đến danh sách lịch sử.
    const moveHistoryListRef = useRef(null);

    // Gom hai nước đi Đỏ - Đen thành một lượt.
    const movePairs = useMemo(() => {

        const pairs = [];

        for (let i = 0; i < moveHistory.length; i += 2) {

            pairs.push({

                number: Math.floor(i / 2) + 1,

                red: moveHistory[i] ?? null,

                black: moveHistory[i + 1] ?? null

            });

        }

        return pairs;

    }, [moveHistory]);

    // Tự động cuộn đến nước đi mới nhất.
    useEffect(() => {

        const historyElement = moveHistoryListRef.current;

        if (historyElement) {

            historyElement.scrollTop =
                historyElement.scrollHeight;

        }

    }, [moveHistory.length]);

    // Thông báo trạng thái trận đấu.
    const [message, setMessage] = useState(
        "Đỏ được đi trước. Hãy chọn một quân cờ."
    );


    // Thông báo giữa màn hình.

    const [gameAlert, setGameAlert] = useState(null);


    // Trạng thái AI đang suy nghĩ.

    const [isAiThinking, setIsAiThinking] = useState(false);


    // ========================================
    // 3.2. QUẢN LÝ ĐỘ KHÓ AI
    // ========================================

    const [aiDifficulty, setAiDifficulty] = useState(
        DEFAULT_AI_DIFFICULTY
    );


    // Lấy cấu hình độ khó hiện tại.

    const aiConfig =
        AI_DIFFICULTIES[aiDifficulty] ??
        AI_DIFFICULTIES[DEFAULT_AI_DIFFICULTY];


    // Độ sâu tìm kiếm của AI.

    const aiDepth = aiConfig.depth;

    // Kiểm tra có bản lưu cho chế độ hiện tại hay không.
    const [hasSavedGame, setHasSavedGame] = useState(
        () => checkSavedGameExists(isComputer)
    );

    // Thông báo thao tác lưu, tải và xóa.
    const [storageMessage, setStorageMessage] = useState("");
        // ========================================

        // ========================================
        // KIỂM TRA BẢN LƯU KHI ĐỔI CHẾ ĐỘ
        // ========================================

        useEffect(() => {

            setHasSavedGame(
                checkSavedGameExists(isComputer)
            );

            setStorageMessage("");

        }, [isComputer]);
    // 4. KIỂM TRA TRẠNG THÁI VÁN CỜ
    // ========================================

    const gameStatus = useMemo(
        () => getGameStatus(board, turn),
        [board, turn]
    );


    // ========================================
    // 5. TÍNH CÁC NƯỚC ĐI HỢP LỆ
    // ========================================

    const possibleMoves = useMemo(() => {

        // Không hiển thị nước đi nếu:
        // - Chưa chọn quân.
        // - Ván cờ đã kết thúc.
        // - Đang đến lượt AI.

        if (
            !selected ||
            gameStatus.isGameOver ||
            (isComputer && turn === "black")
        ) {
            return [];
        }

        return getLegalMoves(
            board,
            selected.row,
            selected.col
        );

    }, [
        board,
        selected,
        gameStatus.isGameOver,
        isComputer,
        turn
    ]);


    // ========================================
    // 6. HÀM XỬ LÝ MỘT NƯỚC ĐI CHUNG
    // ========================================

    /*
     * Hàm applyMove được sử dụng cho cả:
     *
     * 1. Người chơi di chuyển quân.
     * 2. Máy tính thực hiện nước đi.
     *
     * Các chức năng:
     * - Kiểm tra nước đi hợp lệ.
     * - Xử lý ăn quân.
     * - Cập nhật bàn cờ.
     * - Ghi lịch sử.
     * - Chuyển lượt.
     * - Kiểm tra chiếu Tướng.
     * - Kiểm tra chiếu bí.
     */

    const applyMove = useCallback((
        fromRow,
        fromCol,
        toRow,
        toCol,
        source = "human"
    ) => {


        // ------------------------------------
        // 6.1. KIỂM TRA TRẠNG THÁI VÁN CỜ
        // ------------------------------------

        const currentStatus = getGameStatus(
            board,
            turn
        );

        if (currentStatus.isGameOver) {

            setMessage(
                "Ván cờ đã kết thúc."
            );

            return false;

        }


        // ------------------------------------
        // 6.2. LẤY QUÂN CỜ
        // ------------------------------------

        const movingPiece = board[fromRow]?.[fromCol];

        if (!movingPiece) {

            setMessage(
                "Không tìm thấy quân cờ tại vị trí xuất phát."
            );

            return false;

        }


        // Kiểm tra đúng lượt.

        if (movingPiece.color !== turn) {

            setMessage(
                "Không đúng lượt di chuyển của quân cờ."
            );

            return false;

        }


        // ------------------------------------
        // 6.3. KIỂM TRA NƯỚC ĐI HỢP LỆ
        // ------------------------------------

        const validMoves = getLegalMoves(
            board,
            fromRow,
            fromCol
        );

        const isValidMove = validMoves.some(
            move =>
                move.row === toRow &&
                move.col === toCol
        );

        if (!isValidMove) {

            setMessage(
                "Nước đi không hợp lệ. Hãy kiểm tra lại."
            );

            return false;

        }


        // ------------------------------------
        // 6.4. XÁC ĐỊNH QUÂN BỊ ĂN
        // ------------------------------------

        const capturedPiece =
            board[toRow][toCol] ?? null;


        // ------------------------------------
        // 6.4.5. LƯU SNAPSHOT ĐỂ HỖ TRỢ ĐI LẠI (UNDO)
        // ------------------------------------

        const boardSnapshot = board.map(currentRow =>
            currentRow.map(cell => (cell ? { ...cell } : null))
        );

        setUndoStack(prev => [
            ...prev,
            {
                board: boardSnapshot,
                turn,
                lastMove,
                moveHistory
            }
        ]);

        // ------------------------------------
        // 6.5. TẠO BẢN SAO BÀN CỜ
        // ------------------------------------

        const nextBoard = board.map(
            currentRow => [...currentRow]
        );


        // Đưa quân đến vị trí mới.

        nextBoard[toRow][toCol] = movingPiece;


        // Xóa vị trí cũ.

        nextBoard[fromRow][fromCol] = null;


        // ------------------------------------
        // 6.6. XÁC ĐỊNH LƯỢT TIẾP THEO
        // ------------------------------------

        const nextTurn =
            movingPiece.color === "red"
                ? "black"
                : "red";


        // ------------------------------------
        // 6.7. KIỂM TRA TRẠNG THÁI MỚI
        // ------------------------------------

        const nextStatus = getGameStatus(
            nextBoard,
            nextTurn
        );


        // ------------------------------------
        // 6.8. CẬP NHẬT NƯỚC ĐI GẦN NHẤT
        // ------------------------------------

        setLastMove({

            from: {
                row: fromRow,
                col: fromCol
            },

            to: {
                row: toRow,
                col: toCol
            }

        });


        // ------------------------------------
        // 6.9. GHI NHẬN LỊCH SỬ DI CHUYỂN
        // ------------------------------------

        const moveRecord = {

            id: `${Date.now()}-${fromRow}-${fromCol}-${toRow}-${toCol}`,

            piece: movingPiece.label,

            type: movingPiece.type,

            color: movingPiece.color,

            from: getCoordinate(
                fromRow,
                fromCol
            ),

            to: getCoordinate(
                toRow,
                toCol
            ),

            captured: capturedPiece
                ? capturedPiece.label
                : null

        };


        setMoveHistory(previousHistory => [

            ...previousHistory,

            {
                ...moveRecord,
                number: previousHistory.length + 1
            }

        ]);


        // ------------------------------------
        // 6.10. CẬP NHẬT BÀN CỜ VÀ ĐỔI LƯỢT
        // ------------------------------------

        setBoard(nextBoard);

        setTurn(nextTurn);

        setSelected(null);

        setGameAlert(null);


        // ------------------------------------
        // 6.11. XÁC ĐỊNH NGƯỜI THỰC HIỆN
        // ------------------------------------

        const actorName =
            source === "computer"
                ? "Máy tính"
                : isComputer
                    ? "Bạn"
                    : `Quân ${getSideName(movingPiece.color)}`;


        // ------------------------------------
        // 6.12. KIỂM TRA CHIẾU BÍ
        // ------------------------------------

        if (nextStatus.isCheckmate) {

            const winnerName = getSideName(
                nextStatus.winner
            );

            setMessage(
                `CHIẾU BÍ! Quân ${winnerName} chiến thắng.`
            );

            setGameAlert({

                type: "checkmate",

                title: "CHIẾU BÍ!",

                text: `Quân ${winnerName} đã giành chiến thắng!`

            });

            return true;

        }


        // ------------------------------------
        // 6.13. KIỂM TRA HẾT NƯỚC ĐI
        // ------------------------------------

        if (nextStatus.isNoLegalMoveLoss) {

            const winnerName = getSideName(
                nextStatus.winner
            );

            const loserName = getSideName(
                nextTurn
            );

            setMessage(
                `Quân ${loserName} đã hết nước đi hợp lệ. Quân ${winnerName} chiến thắng.`
            );

            setGameAlert({

                type: "finished",

                title: "VÁN CỜ KẾT THÚC!",

                text: `Quân ${loserName} đã hết nước đi hợp lệ. Quân ${winnerName} chiến thắng!`

            });

            return true;

        }


        // ------------------------------------
        // 6.14. KIỂM TRA CHIẾU TƯỚNG
        // ------------------------------------

        if (nextStatus.isCheck) {

            const checkedSide = getSideName(
                nextTurn
            );

            setMessage(
                `CHIẾU TƯỚNG! Quân ${checkedSide} đang bị chiếu.`
            );

            setGameAlert({

                type: "check",

                title: "CHIẾU TƯỚNG!",

                text: `Quân ${checkedSide} đang bị chiếu! Hãy tìm nước đi để bảo vệ Tướng.`

            });

            return true;

        }


        // ------------------------------------
        // 6.15. THÔNG BÁO NƯỚC ĐI
        // ------------------------------------

        if (capturedPiece) {

            setMessage(
                `${actorName} (${movingPiece.label}) đã bắt quân ${capturedPiece.label} tại ${moveRecord.to}. Đến lượt quân ${getSideName(nextTurn)}.`
            );

        } else {

            setMessage(
                `${actorName} (${movingPiece.label}) đã đi từ ${moveRecord.from} đến ${moveRecord.to}. Đến lượt quân ${getSideName(nextTurn)}.`
            );

        }

        return true;

    }, [
        board,
        turn,
        isComputer
    ]);


        // ========================================
        //  QUẢN LÝ LƯU VÀ TẢI VÁN CỜ
        // ========================================


        // ------------------------------------
        // 1. LƯU VÁN CỜ
        // ------------------------------------

        const handleSaveGame = () => {

            if (isAiThinking || (isComputer && turn === "black")) {

                setStorageMessage(
                    "Vui lòng chờ AI hoàn thành nước đi trước khi lưu."
                );

                return;

            }

            const result = saveGame(
                {
                    board,
                    turn,
                    lastMove,
                    moveHistory,
                    aiDifficulty
                },
                isComputer
            );

            setStorageMessage(result.message);

            if (result.ok) {

                setHasSavedGame(true);

                // Đồng bộ bản lưu lên máy chủ nếu người dùng đã đăng nhập
                if (sessionStorage.getItem("kdt_access_token")) {
                    const saveName = `${isComputer ? "Đấu máy" : "Đấu 2 người"} - ${new Date().toLocaleTimeString("vi-VN")}`;
                    createSavedGame({
                        saveName,
                        gameMode: isComputer ? "COMPUTER" : "LOCAL",
                        currentTurn: String(turn || "red").toUpperCase(),
                        boardState: board,
                        lastMove: lastMove || null,
                        moveHistory,
                        aiDifficulty: isComputer ? aiDifficulty : null,
                        matchId: null
                    }).catch(() => {});
                }

                console.log(
                    "KỲ ĐẠO TRANH HÙNG – SAVE GAME",
                    result
                );

            }

        };


        // ------------------------------------
        // 2. TẢI VÁN CỜ
        // ------------------------------------

        const handleLoadGame = () => {

            if (isAiThinking || (isComputer && turn === "black")) {

                setStorageMessage(
                    "Vui lòng chờ AI hoàn thành nước đi trước."
                );

                return;

            }

            const result = loadGame(isComputer);

            if (!result.ok) {

                setStorageMessage(result.message);

                return;

            }

            const savedData = result.data;


            // Khôi phục bàn cờ.
            setBoard(savedData.board);


            // Khôi phục lượt chơi.
            setTurn(savedData.turn);


            // Khôi phục nước đi gần nhất.
            setLastMove(savedData.lastMove);


            // Khôi phục lịch sử.
            setMoveHistory(savedData.moveHistory);


            // Khôi phục độ khó AI.
            setAiDifficulty(savedData.aiDifficulty);


            // Bỏ chọn quân cũ.
            setSelected(null);


            // Xóa thông báo cũ.
            setGameAlert(null);


            // Cập nhật trạng thái.
            setIsAiThinking(false);

            setMessage(
                `Đã tải ván cờ thành công. Đến lượt quân ${getSideName(savedData.turn)}.`
            );

            setStorageMessage(
                "Đã khôi phục ván cờ từ bản lưu."
            );

            setHasSavedGame(true);

            console.log(
                "KỲ ĐẠO TRANH HÙNG – LOAD GAME",
                savedData
            );

        };


        // ------------------------------------
        // 3. XÓA BẢN LƯU
        // ------------------------------------

        const handleDeleteSavedGame = () => {

            const success = deleteSavedGame(isComputer);

            if (success) {

                setHasSavedGame(false);

                setStorageMessage(
                    "Đã xóa bản lưu ván cờ."
                );

            } else {

                setStorageMessage(
                    "Không thể xóa bản lưu."
                );

            }

        };


    // ========================================
    // 7. TỰ ĐỘNG CHO AI THỰC HIỆN NƯỚC ĐI
    // ========================================

    useEffect(() => {

        // Không phải chế độ đấu với máy.

        if (!isComputer) {
            return;
        }


        // Chỉ AI Đen thực hiện nước đi.

        if (turn !== "black") {
            return;
        }


        // Ván đấu đã kết thúc.

        if (gameStatus.isGameOver) {
            return;
        }


        // Cờ dùng để hủy tác vụ khi component thay đổi.

        let cancelled = false;


        // ------------------------------------
        // 7.1. HIỂN THỊ TRẠNG THÁI SUY NGHĨ
        // ------------------------------------

        setIsAiThinking(true);

        setMessage(
            "Máy tính đang phân tích và tìm nước đi tốt nhất..."
        );


        // ------------------------------------
        // 7.2. TẠO TÁC VỤ CHO AI
        // ------------------------------------

        const timerId = window.setTimeout(() => {

            try {


                // --------------------------------
                // 7.3. CHẠY ALPHA-BETA + MOVE ORDERING
                // --------------------------------

                const result = findBestMoveAlphaBeta(
                    board,
                    "black",
                    aiDepth
                );


                // Kiểm tra tác vụ đã bị hủy.

                if (cancelled) {
                    return;
                }


                // --------------------------------
                // 7.4. KIỂM TRA KẾT QUẢ AI
                // --------------------------------

                if (!result.move) {

                    setMessage(
                        "Máy tính không còn nước đi hợp lệ."
                    );

                    return;

                }


                const {
                    fromRow,
                    fromCol,
                    toRow,
                    toCol
                } = result.move;


                // --------------------------------
                // 7.5. KIỂM TRA QUÂN AI
                // --------------------------------

                const aiPiece = board[fromRow]?.[fromCol];

                if (
                    !aiPiece ||
                    aiPiece.color !== "black"
                ) {

                    throw new Error(
                        "AI trả về vị trí xuất phát không hợp lệ."
                    );

                }


                // --------------------------------
                // 7.6. KIỂM TRA NƯỚC ĐI HỢP LỆ
                // --------------------------------

                const legalMoves = getLegalMoves(
                    board,
                    fromRow,
                    fromCol
                );

                const isMoveLegal = legalMoves.some(
                    move =>
                        move.row === toRow &&
                        move.col === toCol
                );

                if (!isMoveLegal) {

                    throw new Error(
                        "AI trả về nước đi không nằm trong danh sách hợp lệ."
                    );

                }


                // --------------------------------
                // 7.7. THỰC HIỆN NƯỚC ĐI AI
                // --------------------------------

                const success = applyMove(
                    fromRow,
                    fromCol,
                    toRow,
                    toCol,
                    "computer"
                );

                if (!success) {

                    throw new Error(
                        "Không thể cập nhật nước đi của AI."
                    );

                }


                // --------------------------------
                // 7.8. GHI LOG KẾT QUẢ AI
                // --------------------------------

                console.log(
                    "KỲ ĐẠO TRANH HÙNG – AI MOVE",
                    {
                        move: result.move,
                        score: result.score,
                        nodesVisited: result.nodesVisited,
                        cutoffs: result.cutoffs,
                        prunedMoves: result.prunedMoves
                    }
                );


            } catch (error) {

                console.error(
                    "Lỗi khi AI thực hiện nước đi:",
                    error
                );

                setMessage(
                    "Máy tính gặp lỗi khi tìm nước đi. Hãy kiểm tra Console."
                );

            } finally {

                if (!cancelled) {
                    setIsAiThinking(false);
                }

            }

        }, AI_THINKING_DELAY);


        // ------------------------------------
        // 7.9. HỦY TÁC VỤ KHI COMPONENT THAY ĐỔI
        // ------------------------------------

        return () => {

            cancelled = true;

            window.clearTimeout(timerId);

        };

    }, [
        isComputer,
        turn,
        board,
        gameStatus.isGameOver,
        applyMove,
        aiDepth
    ]);


    // ========================================
    // 8. NỘI DUNG TRẠNG THÁI VÁN ĐẤU
    // ========================================

    const getStatusText = () => {

        if (gameStatus.isCheckmate) {
            return "Chiếu bí";
        }

        if (gameStatus.isNoLegalMoveLoss) {
            return "Hết nước đi";
        }

        if (gameStatus.isCheck) {
            return `Quân ${getSideName(turn)} đang bị chiếu`;
        }

        if (isAiThinking) {
            return "Máy tính đang suy nghĩ";
        }

        return "Đang diễn ra";

    };


    // ========================================
    // 9. XỬ LÝ CHỌN VÀ DI CHUYỂN QUÂN
    // ========================================

    const handleSquareClick = (row, col) => {

        const clickedPiece = board[row]?.[col];


        // ------------------------------------
        // 9.1. KIỂM TRA VÁN CỜ ĐÃ KẾT THÚC
        // ------------------------------------

        if (gameStatus.isGameOver) {

            setMessage(
                `Ván cờ đã kết thúc. Quân ${getSideName(gameStatus.winner)} chiến thắng. Hãy đặt lại bàn cờ để chơi ván mới.`
            );

            return;

        }


        // ------------------------------------
        // 9.2. ĐANG ĐẾN LƯỢT AI
        // ------------------------------------

        if (isComputer && turn === "black") {

            setMessage(
                isAiThinking
                    ? "Máy tính đang suy nghĩ. Vui lòng chờ."
                    : "Hiện tại đến lượt máy tính."
            );

            return;

        }


        // ------------------------------------
        // 9.3. CHƯA CHỌN QUÂN
        // ------------------------------------

        if (selected === null) {

            if (!clickedPiece) {

                setMessage(
                    "Bạn cần chọn một quân cờ trước."
                );

                return;

            }


            // Kiểm tra lượt đi.

            if (clickedPiece.color !== turn) {

                setMessage(
                    `Hiện tại đến lượt quân ${getSideName(turn)}.`
                );

                return;

            }


            // Chọn quân.

            setSelected({
                row,
                col
            });


            // Lấy danh sách nước đi hợp lệ.

            const moves = getLegalMoves(
                board,
                row,
                col
            );


            if (moves.length > 0) {

                if (gameStatus.isCheck) {

                    setMessage(
                        `Tướng đang bị chiếu! Hãy tìm nước đi giải cứu Tướng bằng quân ${clickedPiece.label}.`
                    );

                } else {

                    setMessage(
                        `Đã chọn quân ${clickedPiece.label}. Hãy chọn một vị trí được đánh dấu.`
                    );

                }

            } else {

                setMessage(
                    `Quân ${clickedPiece.label} hiện không có nước đi hợp lệ.`
                );

            }

            return;

        }


        // ------------------------------------
        // 9.4. LẤY QUÂN ĐANG ĐƯỢC CHỌN
        // ------------------------------------

        const selectedPiece =
            board[selected.row]?.[selected.col];


        if (!selectedPiece) {

            setSelected(null);

            setMessage(
                "Không tìm thấy quân cờ được chọn."
            );

            return;

        }


        // ------------------------------------
        // 9.5. BỎ CHỌN QUÂN
        // ------------------------------------

        if (
            selected.row === row &&
            selected.col === col
        ) {

            setSelected(null);

            setMessage(
                "Đã bỏ chọn quân cờ."
            );

            return;

        }


        // ------------------------------------
        // 9.6. CHỌN QUÂN CÙNG MÀU
        // ------------------------------------

        if (
            clickedPiece &&
            clickedPiece.color === selectedPiece.color
        ) {

            setSelected({
                row,
                col
            });


            const moves = getLegalMoves(
                board,
                row,
                col
            );


            setMessage(
                moves.length > 0
                    ? `Đã chọn quân ${clickedPiece.label}. Có ${moves.length} nước đi hợp lệ.`
                    : `Quân ${clickedPiece.label} hiện không có nước đi hợp lệ.`
            );

            return;

        }


        // ------------------------------------
        // 9.7. KIỂM TRA PSEUDO-LEGAL MOVES
        // ------------------------------------

        const pseudoMoves = getPseudoLegalMoves(
            board,
            selected.row,
            selected.col
        );


        const isPseudoLegal = pseudoMoves.some(
            move =>
                move.row === row &&
                move.col === col
        );


        // ------------------------------------
        // 9.8. KIỂM TRA LEGAL MOVES
        // ------------------------------------

        const validMoves = getLegalMoves(
            board,
            selected.row,
            selected.col
        );


        const isValidMove = validMoves.some(
            move =>
                move.row === row &&
                move.col === col
        );


        // ------------------------------------
        // 9.9. TỪ CHỐI NƯỚC ĐI KHÔNG HỢP LỆ
        // ------------------------------------

        if (!isValidMove) {

            if (isPseudoLegal) {

                setMessage(
                    "Nước đi này khiến Tướng phe bạn bị chiếu hoặc làm hai Tướng đối mặt. Hãy chọn nước đi khác."
                );

            } else {

                setMessage(
                    "Nước đi không hợp lệ. Hãy chọn vị trí được đánh dấu."
                );

            }

            return;

        }


        // ------------------------------------
        // 9.10. THỰC HIỆN NƯỚC ĐI NGƯỜI CHƠI
        // ------------------------------------

        applyMove(
            selected.row,
            selected.col,
            row,
            col,
            "human"
        );

    };


    // ========================================
    // 10. ĐẶT LẠI BÀN CỜ
    // ========================================

    const handleResetBoard = () => {

        setBoard(createInitialBoard());

        setTurn("red");

        setSelected(null);

        setLastMove(null);

        setMoveHistory([]);

        setUndoStack([]);

        setGameAlert(null);

        setIsAiThinking(false);

        setMessage(
            "Bàn cờ đã được khôi phục. Đến lượt quân Đỏ."
        );

    };

    // Đi lại (Undo) không giới hạn trong chế độ đấu với AI & 2 người trên máy
    const handleUndoMove = () => {
        if (isAiThinking || undoStack.length === 0) {
            return;
        }

        // Ở chế độ đấu với AI: quay về lượt gần nhất của người chơi (Quân Đỏ)
        let targetIndex = undoStack.length - 1;
        if (isComputer) {
            while (targetIndex > 0 && undoStack[targetIndex].turn !== "red") {
                targetIndex--;
            }
        }

        const snapshot = undoStack[targetIndex];
        if (!snapshot) {
            return;
        }

        setBoard(snapshot.board);
        setTurn(snapshot.turn);
        setLastMove(snapshot.lastMove);
        setMoveHistory(snapshot.moveHistory);
        setUndoStack(prev => prev.slice(0, targetIndex));
        setSelected(null);
        setGameAlert(null);
        setMessage(
            isComputer
                ? "Đã đi lại nước cờ trước. Mời bạn chọn nước đi mới."
                : `Đã hoàn tác nước đi. Đến lượt quân ${getSideName(snapshot.turn)}.`
        );
    };


    // ========================================
    // 11. HIỂN THỊ GIAO DIỆN
    // ========================================

    return (

        <section className="chess-game-layout">


            {/* =================================
                KHU VỰC BÀN CỜ
            ================================= */}

            <div className="chess-board-column">


                {/* KỲ THỦ ĐEN */}

                <PlayerInfo
                    side="black"
                    name={
                        isComputer
                            ? "Máy tính"
                            : "Đối thủ"
                    }
                    description={
                        isComputer
                            ? "AI Minimax + Alpha-Beta"
                            : "Người chơi phía Đen"
                    }
                    symbol="將"
                    isActive={turn === "black" && !gameStatus.isGameOver}
                    isThinking={isComputer && isAiThinking}
                    isGameOver={gameStatus.isGameOver}
                />


                {/* KHUNG BÀN CỜ */}

                <div className="xiangqi-board-frame">

                    <div className="xiangqi-board">


                        {/* =================================
                            ĐƯỜNG KẺ BÀN CỜ
                        ================================= */}

                        <svg
                            className="board-lines"
                            viewBox="0 0 800 900"
                            preserveAspectRatio="none"
                            aria-hidden="true"
                        >

                            {/* VIỀN NGOÀI */}

                            <rect
                                x="50"
                                y="50"
                                width="700"
                                height="800"
                            />


                            {/* 10 ĐƯỜNG NGANG */}

                            {Array.from(
                                { length: 10 },
                                (_, row) => {

                                    const y =
                                        50 + row * (800 / 9);

                                    return (

                                        <line
                                            key={`horizontal-${row}`}
                                            x1="50"
                                            y1={y}
                                            x2="750"
                                            y2={y}
                                        />

                                    );

                                }
                            )}


                            {/* 9 ĐƯỜNG DỌC */}

                            {Array.from(
                                { length: 9 },
                                (_, col) => {

                                    const x =
                                        50 + col * (700 / 8);


                                    // Hai đường biên chạy xuyên suốt.

                                    if (
                                        col === 0 ||
                                        col === 8
                                    ) {

                                        return (

                                            <line
                                                key={`vertical-${col}`}
                                                x1={x}
                                                y1="50"
                                                x2={x}
                                                y2="850"
                                            />

                                        );

                                    }


                                    // Các đường dọc ngắt tại sông.

                                    return (

                                        <g key={`vertical-${col}`}>

                                            <line
                                                x1={x}
                                                y1="50"
                                                x2={x}
                                                y2="405.56"
                                            />

                                            <line
                                                x1={x}
                                                y1="494.44"
                                                x2={x}
                                                y2="850"
                                            />

                                        </g>

                                    );

                                }
                            )}


                            {/* CUNG TƯỚNG ĐEN */}

                            <line
                                x1="312.5"
                                y1="50"
                                x2="487.5"
                                y2="227.78"
                            />

                            <line
                                x1="487.5"
                                y1="50"
                                x2="312.5"
                                y2="227.78"
                            />


                            {/* CUNG TƯỚNG ĐỎ */}

                            <line
                                x1="312.5"
                                y1="672.22"
                                x2="487.5"
                                y2="850"
                            />

                            <line
                                x1="487.5"
                                y1="672.22"
                                x2="312.5"
                                y2="850"
                            />


                            {/* TÊN THƯƠNG HIỆU */}

                            <text
                                className="river-brand"
                                x="400"
                                y="463"
                                textAnchor="middle"
                            >
                                KỲ ĐẠO TRANH HÙNG
                            </text>

                        </svg>


                        {/* =================================
                            90 GIAO ĐIỂM BÀN CỜ
                        ================================= */}

                        <div className="board-points">

                            {board.map((row, rowIndex) => (

                                row.map((piece, colIndex) => {


                                    // Quân đang được chọn.

                                    const isSelected =
                                        selected?.row === rowIndex &&
                                        selected?.col === colIndex;


                                    // Vị trí đi gần nhất.

                                    const isLastMove =
                                        Boolean(
                                            lastMove &&
                                            (
                                                (
                                                    lastMove.from.row === rowIndex &&
                                                    lastMove.from.col === colIndex
                                                ) ||
                                                (
                                                    lastMove.to.row === rowIndex &&
                                                    lastMove.to.col === colIndex
                                                )
                                            )
                                        );


                                    // Vị trí có thể di chuyển.

                                    const isPossibleMove =
                                        possibleMoves.some(
                                            move =>
                                                move.row === rowIndex &&
                                                move.col === colIndex
                                        );


                                    return (

                                        <ChessSquare
                                            key={`${rowIndex}-${colIndex}`}

                                            row={rowIndex}

                                            col={colIndex}

                                            piece={piece}

                                            isSelected={isSelected}

                                            isLastMove={isLastMove}

                                            isPossibleMove={isPossibleMove}

                                            onClick={() =>
                                                handleSquareClick(
                                                    rowIndex,
                                                    colIndex
                                                )
                                            }

                                        />

                                    );

                                })

                            ))}

                        </div>

                    </div>

                </div>


                {/* KỲ THỦ ĐỎ */}

                <PlayerInfo
                    side="red"
                    name="Bạn"
                    description="Kỳ thủ phía Đỏ"
                    symbol="帥"
                    isActive={turn === "red" && !gameStatus.isGameOver}
                    isGameOver={gameStatus.isGameOver}
                />

            </div>


            {/* =================================
                BẢNG THÔNG TIN TRẬN ĐẤU
            ================================= */}

            <aside className="game-info-panel">

                <span className="section-label">
                    XIANGQI BOARD
                </span>

                <h2>Thông tin trận đấu</h2>


                {/* TRẠNG THÁI HIỆN TẠI */}

                <div
                    className={`game-status-message ${
                        gameStatus.isCheck ? "check-warning" : ""
                    }`}
                >
                    {message}
                </div>


                {/* THIẾT LẬP TRẬN ĐẤU */}

                <div className="match-info-card">

                    <h3>Thiết lập trận đấu</h3>


                    {/* CHỌN ĐỘ KHÓ AI */}

                    {isComputer && (

                        <div className="match-info-row ai-difficulty-row">

                            <label htmlFor="ai-difficulty">
                                Độ khó AI
                            </label>

                            <select
                                id="ai-difficulty"
                                className="ai-difficulty-select"
                                value={aiDifficulty}
                                disabled={
                                    turn === "black" ||
                                    isAiThinking ||
                                    gameStatus.isGameOver
                                }
                                onChange={(event) => {

                                    setAiDifficulty(
                                        event.target.value
                                    );

                                }}
                            >

                                {Object.entries(AI_DIFFICULTIES).map(
                                    ([key, config]) => (

                                        <option
                                            key={key}
                                            value={key}
                                        >
                                            {config.label}
                                        </option>

                                    )
                                )}

                            </select>

                        </div>

                    )}


                    {/* CHẾ ĐỘ CHƠI */}

                    <div className="match-info-row">

                        <span>Chế độ</span>

                        <strong>
                            {isComputer
                                ? "Đấu với máy"
                                : "Đối kháng"}
                        </strong>

                    </div>


                    {/* NGƯỜI CHƠI */}

                    <div className="match-info-row">

                        <span>Người chơi</span>

                        <strong>
                            {isComputer
                                ? "1 người + AI"
                                : "2 kỳ thủ"}
                        </strong>

                    </div>


                    {/* THUẬT TOÁN AI */}

                    {isComputer && (

                        <div className="match-info-row">

                            <span>Thuật toán AI</span>

                            <strong>
                                Alpha-Beta
                            </strong>

                        </div>

                    )}


                    {/* ĐỘ SÂU TÌM KIẾM */}

                    {isComputer && (

                        <div className="match-info-row">

                            <span>Độ sâu tìm kiếm</span>

                            <strong>
                                Depth {aiDepth}
                            </strong>

                        </div>

                    )}


                    {/* THỜI GIAN */}

                    <div className="match-info-row">

                        <span>Thời gian</span>

                        <strong>
                            10 phút / người
                        </strong>

                    </div>


                    {/* LƯỢT HIỆN TẠI */}

                    <div className="match-info-row">

                        <span>Lượt hiện tại</span>

                        <strong>

                            {gameStatus.isGameOver
                                ? "Đã kết thúc"
                                : isAiThinking
                                    ? "Máy tính đang suy nghĩ..."
                                    : `Quân ${getSideName(turn)}`}

                        </strong>

                    </div>


                    {/* SỐ NƯỚC ĐI */}

                    <div className="match-info-row">

                        <span>Số nước đi</span>

                        <strong>
                            {moveHistory.length}
                        </strong>

                    </div>


                    {/* TRẠNG THÁI VÁN ĐẤU */}

                    <div className="match-info-row">

                        <span>Trạng thái</span>

                        <strong>
                            {getStatusText()}
                        </strong>

                    </div>


                    {/* KẾT QUẢ */}

                    {gameStatus.isGameOver && (

                        <div className="match-info-row">

                            <span>Kết quả</span>

                            <strong>
                                Quân {getSideName(gameStatus.winner)} thắng
                            </strong>

                        </div>

                    )}

                </div>

                {/* =================================
                    QUẢN LÝ LƯU VÀ TẢI VÁN CỜ
                ================================= */}

                <div className="game-save-section">

                    <h3>Quản lý ván cờ</h3>

                    <div className="game-save-actions">

                        {/* ĐI LẠI (UNDO) */}

                        <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={handleUndoMove}
                            disabled={
                                undoStack.length === 0 ||
                                isAiThinking ||
                                (isComputer && turn === "black")
                            }
                        >
                            ↩ Đi lại (Undo)
                        </button>

                        {/* LƯU VÁN CỜ */}

                        <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={handleSaveGame}
                            disabled={
                                isAiThinking ||
                                (isComputer && turn === "black")
                            }
                        >
                            💾 Lưu ván cờ
                        </button>


                        {/* TẢI VÁN ĐÃ LƯU */}

                        <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={handleLoadGame}
                            disabled={
                                !hasSavedGame ||
                                isAiThinking ||
                                (isComputer && turn === "black")
                            }
                        >
                            ↻ Tải ván đã lưu
                        </button>


                        {/* XÓA BẢN LƯU */}

                        <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={handleDeleteSavedGame}
                            disabled={
                                !hasSavedGame ||
                                isAiThinking
                            }
                        >
                            🗑 Xóa bản lưu
                        </button>

                    </div>


                    {/* THÔNG BÁO */}

                    <p className="game-save-status">

                        {storageMessage ||
                            (
                                hasSavedGame
                                    ? "Đã tìm thấy bản lưu trên thiết bị này."
                                    : "Chưa có ván cờ nào được lưu."
                            )
                        }

                    </p>

                </div>


                {/* =================================
                    LỊCH SỬ NƯỚC ĐI
                ================================= */}

                <div className="move-history-section">

                    <div className="move-history-heading">

                        <h3>Lịch sử nước đi</h3>

                        <span className="move-history-count">
                            {moveHistory.length} nước
                        </span>

                    </div>

                    {moveHistory.length === 0 ? (

                        <div className="empty-history">

                            <span className="empty-history-icon">
                                ♟
                            </span>

                            <p>Chưa có nước đi nào.</p>

                            <small>
                                Các nước di chuyển sẽ xuất hiện tại đây.
                            </small>

                        </div>

                    ) : (

                        <ol
                            className="move-history-list"
                            ref={moveHistoryListRef}
                            aria-label="Danh sách lịch sử nước đi"
                            aria-live="polite"
                            aria-relevant="additions"
                        >

                            {movePairs.map((pair) => (

                                <li
                                    key={pair.number}
                                    className="move-history-round"
                                >

                                    {/* SỐ THỨ TỰ LƯỢT */}

                                    <div className="move-history-round-number">
                                        Lượt {pair.number}
                                    </div>


                                    <div className="move-history-round-content">

                                        {/* NƯỚC ĐI QUÂN ĐỎ */}

                                        {pair.red && (

                                            <div
                                                className={`move-history-item history-red ${
                                                    pair.red.id === moveHistory[moveHistory.length - 1]?.id
                                                        ? "history-latest"
                                                        : ""
                                                }`}
                                            >

                                                <div className="history-piece-info">

                                                    <span className="history-piece-symbol history-color-red">
                                                        {pair.red.piece}
                                                    </span>

                                                    <div className="history-piece-details">

                                                        <strong>Quân Đỏ</strong>

                                                        <small>
                                                            {pair.red.from} → {pair.red.to}
                                                        </small>

                                                    </div>

                                                </div>

                                                {pair.red.captured && (

                                                    <span className="history-captured">
                                                        Bắt {pair.red.captured}
                                                    </span>

                                                )}

                                                {pair.red.id === moveHistory[moveHistory.length - 1]?.id && (

                                                    <span className="history-latest-label">
                                                        Mới nhất
                                                    </span>

                                                )}

                                            </div>

                                        )}


                                        {/* NƯỚC ĐI QUÂN ĐEN */}

                                        {pair.black ? (

                                            <div
                                                className={`move-history-item history-black ${
                                                    pair.black.id === moveHistory[moveHistory.length - 1]?.id
                                                        ? "history-latest"
                                                        : ""
                                                }`}
                                            >

                                                <div className="history-piece-info">

                                                    <span className="history-piece-symbol history-color-black">
                                                        {pair.black.piece}
                                                    </span>

                                                    <div className="history-piece-details">

                                                        <strong>Quân Đen</strong>

                                                        <small>
                                                            {pair.black.from} → {pair.black.to}
                                                        </small>

                                                    </div>

                                                </div>

                                                {pair.black.captured && (

                                                    <span className="history-captured">
                                                        Bắt {pair.black.captured}
                                                    </span>

                                                )}

                                                {pair.black.id === moveHistory[moveHistory.length - 1]?.id && (

                                                    <span className="history-latest-label">
                                                        Mới nhất
                                                    </span>

                                                )}

                                            </div>

                                        ) : (

                                            <div className="move-history-waiting">
                                                Đang chờ quân Đen di chuyển...
                                            </div>

                                        )}

                                    </div>

                                </li>

                            ))}

                        </ol>

                    )}

                </div>


                {/* =================================
                    HƯỚNG DẪN
                ================================= */}

                <div className="board-instruction">

                    <h3>Hướng dẫn</h3>

                    <p>1. Chọn quân cờ đúng lượt.</p>

                    <p>2. Chọn vị trí được đánh dấu.</p>

                    <p>3. Không để Tướng của mình bị chiếu.</p>

                    <p>4. Tìm cách chiếu bí đối phương.</p>


                    {isComputer && (

                        <p>
                            5. Sau lượt Đỏ, máy tính sẽ tự động thực hiện nước đi.
                        </p>

                    )}

                </div>


                {/* =================================
                    LƯU Ý LUẬT CHƠI
                ================================= */}

                <div className="board-rule-note">

                    {isComputer ? (

                        <>
                            Chế độ đấu với máy sử dụng Minimax,
                            Alpha-Beta Pruning và Move Ordering.

                            Độ sâu tìm kiếm hiện tại: {aiDepth}.

                            Đồng hồ đếm ngược chưa được tích hợp.
                        </>

                    ) : (

                        <>
                            Hệ thống đã kiểm tra luật di chuyển,
                            bảo vệ Tướng, hai Tướng đối mặt,
                            chiếu Tướng và tình trạng hết nước đi.

                            Đồng hồ đếm ngược chưa được tích hợp.
                        </>

                    )}

                </div>


                {/* =================================
                    ĐẶT LẠI BÀN CỜ
                ================================= */}

                <button
                    type="button"
                    className="btn btn-secondary board-reset-button"
                    onClick={handleResetBoard}
                >

                    ↻ Đặt lại bàn cờ

                </button>

            </aside>


            {/* =================================
                THÔNG BÁO GIỮA MÀN HÌNH
            ================================= */}

            {gameAlert && (

                gameAlert.type === "check" ? (

                    <div
                        key={moveHistory.length}
                        className="game-check-notice"
                    >
                        CHIẾU TƯỚNG
                    </div>

                ) : (

                    <div className="game-alert-overlay">

                        <div
                            className={`game-alert-modal game-alert-${gameAlert.type}`}
                        >

                            <div className="game-alert-icon">

                                {gameAlert.type === "checkmate"
                                    ? "♔"
                                    : "🏆"}

                            </div>

                            <span className="game-alert-brand">
                                KỲ ĐẠO TRANH HÙNG
                            </span>

                            <h2>
                                {gameAlert.title}
                            </h2>

                            <p>
                                {gameAlert.text}
                            </p>

                            <button
                                type="button"
                                className="game-alert-button"
                                onClick={() => setGameAlert(null)}
                            >
                                ĐÃ HIỂU
                            </button>

                        </div>

                    </div>

                )

            )}

        </section>

    );

}

export default ChessBoard;
