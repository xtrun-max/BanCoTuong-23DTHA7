import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState
} from "react";

import { useAuth } from "../contexts/AuthContext";
import { useRoomRealtime } from "../hooks/useRoomRealtime";
import {
    getLegalMoves,
    isGeneralInCheck
} from "../game/movementRules";
import {
    BOARD_ROWS,
    BOARD_COLS,
    toViewCoord,
    toBoardCoord
} from "../game/boardOrientation";

import {
    getMatch,
    spectateMatch,
    makeMove,
    requestRematch,
    resignMatch,
    offerDraw,
    acceptDraw,
    declineDraw,
    offerUndo,
    acceptUndo,
    declineUndo,
    abortMatch
} from "../services/matchService";
import { createSavedGame } from "../services/savedGameService";

import ChessSquare from "./ChessSquare";
import PlayerInfo from "./PlayerInfo";
import "../pages/NewFeatures.css";

const END_REASON_TEXT = {
    CHECKMATE: "Chiếu bí",
    NO_LEGAL_MOVE: "Hết nước đi hợp lệ",
    TIMEOUT: "Hết thời gian",
    RESIGNATION: "Đầu hàng",
    DRAW_AGREEMENT: "Thỏa thuận hòa",
    DISCONNECT: "Mất kết nối quá thời gian chờ",
    REPETITION: "Lặp thế cờ 3 lần",
    PERPETUAL_CHECK: "Phạm luật chiếu dai",
    MOVE_LIMIT: "60 nước liên tiếp không ăn quân",
    ABORTED: "Trận đấu bị hủy"
};

// ============================================================
// 1. CẤU HÌNH QUÂN CỜ
// ============================================================

const PIECE_LABELS = {
    red: {
        rook: "俥",
        horse: "傌",
        elephant: "相",
        advisor: "仕",
        general: "帥",
        cannon: "炮",
        soldier: "兵"
    },
    black: {
        rook: "車",
        horse: "馬",
        elephant: "象",
        advisor: "士",
        general: "將",
        cannon: "砲",
        soldier: "卒"
    }
};

const PIECE_TYPE_ALIASES = {
    ROOK: "rook",
    CHARIOT: "rook",
    XE: "rook",

    HORSE: "horse",
    KNIGHT: "horse",
    MA: "horse",

    ELEPHANT: "elephant",
    BISHOP: "elephant",
    TUONG: "elephant",

    ADVISOR: "advisor",
    GUARD: "advisor",
    SI: "advisor",

    GENERAL: "general",
    KING: "general",
    TUONG_VUA: "general",

    CANNON: "cannon",
    PHAO: "cannon",

    SOLDIER: "soldier",
    PAWN: "soldier",
    TOT: "soldier"
};

const LABEL_TO_TYPE = Object.fromEntries(
    Object.entries(PIECE_LABELS).flatMap(([color, pieces]) =>
        Object.entries(pieces).map(([type, label]) => [
            label,
            type
        ])
    )
);

// ============================================================
// 2. HÀM CHUẨN HÓA DỮ LIỆU BACKEND
// ============================================================

function normalizeColor(value) {
    const color = String(value ?? "").trim().toLowerCase();

    if (
        color === "r" ||
        color === "red" ||
        color.includes("red")
    ) {
        return "red";
    }

    if (
        color === "b" ||
        color === "black" ||
        color.includes("black")
    ) {
        return "black";
    }

    return color;
}

function normalizePiece(piece) {
    if (!piece) {
        return null;
    }

    if (typeof piece !== "object") {
        return null;
    }

    const color = normalizeColor(
        piece.color ?? piece.side ?? piece.playerColor
    );

    const rawLabel =
        piece.label ??
        piece.symbol ??
        piece.displayName ??
        "";

    const rawType = String(
        piece.type ??
        piece.pieceType ??
        piece.kind ??
        LABEL_TO_TYPE[rawLabel] ??
        ""
    );

    const typeKey = rawType
        .split(".")
        .pop()
        .replace(/[\s-]/g, "_")
        .toUpperCase();

    const type =
        PIECE_TYPE_ALIASES[typeKey] ??
        rawType.toLowerCase();

    const label =
        rawLabel ||
        PIECE_LABELS[color]?.[type] ||
        type;

    return {
        ...piece,
        type,
        color,
        label
    };
}

function normalizeBoardState(rawBoard) {
    let board = rawBoard;

    if (typeof board === "string") {
        try {
            board = JSON.parse(board);
        } catch {
            throw new Error("Không thể đọc dữ liệu bàn cờ từ Server.");
        }
    }

    if (!Array.isArray(board) || board.length !== 10) {
        throw new Error("Bàn cờ từ Server không có đủ 10 hàng.");
    }

    return board.map((row, rowIndex) => {
        if (!Array.isArray(row) || row.length !== 9) {
            throw new Error(
                `Dữ liệu hàng ${rowIndex + 1} không đủ 9 cột.`
            );
        }

        return row.map(normalizePiece);
    });
}

function normalizeMatch(response) {
    const data =
        response?.match ??
        response?.data?.match ??
        response?.data ??
        response;

    if (!data || typeof data !== "object") {
        throw new Error("Server không trả về dữ liệu trận đấu.");
    }

    return {
        ...data,
        boardState: normalizeBoardState(data.boardState),
        currentTurn: String(data.currentTurn ?? "RED").toUpperCase(),
        matchStatus: String(data.matchStatus ?? "").toUpperCase(),
        moveCount: Number(data.moveCount ?? 0)
    };
}

// ============================================================
// 3. HÀM HỖ TRỢ
// ============================================================

function getSideName(color) {
    return color === "red" ? "Đỏ" : "Đen";
}

function getCoordinate(row, col) {
    const columns = "ABCDEFGHI";
    return `${columns[col]}${10 - row}`;
}

function formatClock(milliseconds) {
    const totalSeconds = Math.ceil(
        Math.max(0, Number(milliseconds) || 0) / 1000
    );

    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;

    return (
        `${String(minutes).padStart(2, "0")}:` +
        `${String(seconds).padStart(2, "0")}`
    );
}

// Backend hiện trả LocalDateTime không kèm múi giờ.
// Chuẩn hóa phần mili giây để trình duyệt đọc được.
function parseServerTimestamp(value) {
    if (!value) {
        return NaN;
    }

    let timestamp = String(value).trim().replace(" ", "T");

    timestamp = timestamp.replace(
        /(\.\d{3})\d+/,
        "$1"
    );

    return Date.parse(timestamp);
}

function getPieceSignature(piece) {
    if (!piece) {
        return null;
    }

    return `${piece.color}|${piece.type}|${piece.label}`;
}

// ============================================================
// 4. NHẬN DIỆN NƯỚC ĐI TỪ HAI TRẠNG THÁI BÀN CỜ
// ============================================================

function detectMove(previousBoard, nextBoard, moveNumber) {
    const removedPieces = [];
    const addedPieces = [];

    for (let row = 0; row < 10; row++) {
        for (let col = 0; col < 9; col++) {
            const oldPiece = previousBoard[row]?.[col] ?? null;
            const newPiece = nextBoard[row]?.[col] ?? null;

            if (
                getPieceSignature(oldPiece) ===
                getPieceSignature(newPiece)
            ) {
                continue;
            }

            if (oldPiece && !newPiece) {
                removedPieces.push({
                    row,
                    col,
                    piece: oldPiece
                });
            }

            if (
                newPiece &&
                getPieceSignature(oldPiece) !==
                getPieceSignature(newPiece)
            ) {
                addedPieces.push({
                    row,
                    col,
                    piece: newPiece
                });
            }
        }
    }

    // Một nước đi bình thường làm thay đổi hai vị trí:
    // vị trí xuất phát và vị trí đích.
    if (
        removedPieces.length !== 1 ||
        addedPieces.length !== 1
    ) {
        return null;
    }

    const from = removedPieces[0];
    const to = addedPieces[0];

    if (from.row === to.row && from.col === to.col) {
        return null;
    }

    const capturedPiece =
        previousBoard[to.row]?.[to.col] ?? null;

    const movingPiece = from.piece;

    return {
        id: `move-${moveNumber}`,
        number: moveNumber,
        piece: movingPiece.label,
        type: movingPiece.type,
        color: movingPiece.color,
        from: getCoordinate(from.row, from.col),
        to: getCoordinate(to.row, to.col),
        captured: capturedPiece?.label ?? null
    };
}

// ============================================================
// 5. SVG BÀN CỜ
// SỬ DỤNG CÙNG HỆ TỌA ĐỘ VỚI CHESSBOARD.JSX
// ============================================================

function BoardLines() {
    return (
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
            {Array.from({ length: 10 }, (_, row) => {
                const y = 50 + row * (800 / 9);

                return (
                    <line
                        key={`horizontal-${row}`}
                        x1="50"
                        y1={y}
                        x2="750"
                        y2={y}
                    />
                );
            })}

            {/* 9 ĐƯỜNG DỌC */}
            {Array.from({ length: 9 }, (_, col) => {
                const x = 50 + col * (700 / 8);

                if (col === 0 || col === 8) {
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
            })}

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

            {/* DÒNG CHỮ TRÊN SÔNG - LUÔN ĐÚNG CHIỀU ĐỌC CHO NGƯỜI CHƠI */}
            <text
                className="river-brand"
                x="230"
                y="463"
                textAnchor="middle"
            >
                楚河
            </text>

            <text
                className="river-brand"
                x="570"
                y="463"
                textAnchor="middle"
            >
                漢界
            </text>
        </svg>
    );
}

// ============================================================
// 6. COMPONENT ONLINE CHESS BOARD
// ============================================================

function OnlineChessBoard({ roomCode, spectate = false }) {
    const { user } = useAuth();

    // --------------------------------------------------------
    // 6.1. TRẠNG THÁI
    // --------------------------------------------------------

    const [match, setMatch] = useState(null);
    const [selected, setSelected] = useState(null);
    const [lastMove, setLastMove] = useState(null);

    const [moveHistory, setMoveHistory] = useState([]);

    const [message, setMessage] = useState(
        "Đang kết nối trận đấu..."
    );

    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [rematchSubmitting, setRematchSubmitting] = useState(false);
    const [actionSubmitting, setActionSubmitting] = useState(false);
    const [saveNotice, setSaveNotice] = useState("");
    const [disconnectNotice, setDisconnectNotice] = useState(null);

    const [connectionError, setConnectionError] = useState("");
    const [clockNow, setClockNow] = useState(Date.now());
    const [gameAlert, setGameAlert] = useState(null);

    // --------------------------------------------------------
    // 6.2. REF KIỂM SOÁT ĐỒNG BỘ
    // --------------------------------------------------------

    const matchRef = useRef(null);
    const pollInFlightRef = useRef(false);
    const submittingRef = useRef(false);
    const activeRoomRef = useRef(roomCode);
    const mountedRef = useRef(false);
    const alertKeyRef = useRef(null);

    const moveHistoryListRef = useRef(null);

    // --------------------------------------------------------
    // 6.3. XÁC ĐỊNH NƯỚC ĐI GẦN NHẤT TỪ BACKEND
    // --------------------------------------------------------

    const applyServerMatch = useCallback(
        (response, source = "poll") => {
            const incoming = normalizeMatch(response);
            const previous = matchRef.current;

            let nextMatch = incoming;

            const isSameMatch =
                previous &&
                String(previous.id ?? previous.roomCode) ===
                String(incoming.id ?? incoming.roomCode);

            if (isSameMatch) {
                const previousCount = Number(previous.moveCount ?? 0);
                const incomingCount = Number(incoming.moveCount ?? 0);

                // Không nhận dữ liệu cũ hơn trạng thái hiện tại.
                if (incomingCount < previousCount) {
                    return false;
                }

                // Cùng số nước đi: giữ bàn cờ và lượt đã xác nhận.
                if (incomingCount === previousCount) {
                    nextMatch = {
                        ...incoming,
                        boardState: previous.boardState,
                        currentTurn: previous.currentTurn,
                        turnStartedAt: previous.turnStartedAt
                    };

                    // Không để phản hồi cũ làm trận đã kết thúc
                    // quay trở lại trạng thái đang chơi.
                    if (
                        previous.matchStatus !== "PLAYING" &&
                        incoming.matchStatus === "PLAYING"
                    ) {
                        nextMatch.matchStatus = previous.matchStatus;
                    }
                } else {
                    // Có nước đi mới.
                    const detectedMove = detectMove(
                        previous.boardState,
                        incoming.boardState,
                        incomingCount
                    );

                    setSelected(null);

                    if (detectedMove) {
                        setLastMove({
                            from: {
                                row: previous.boardState.findIndex(
                                    row => false
                                ),
                                col: 0
                            },
                            to: null
                        });

                        // Lưu nước đi theo số thứ tự từ Server.
                        setMoveHistory(previousHistory => {
                            if (
                                previousHistory.some(
                                    move => move.id === detectedMove.id
                                )
                            ) {
                                return previousHistory;
                            }

                            return [
                                ...previousHistory,
                                detectedMove
                            ];
                        });

                        // Xác định vị trí cuối để tô sáng.
                        const fromIndex = previous.boardState
                            .flatMap((row, rowIndex) =>
                                row.map((piece, colIndex) => ({
                                    piece,
                                    row: rowIndex,
                                    col: colIndex
                                }))
                            )
                            .find(item =>
                                item.piece &&
                                item.piece.color === detectedMove.color &&
                                item.piece.label === detectedMove.piece &&
                                getCoordinate(item.row, item.col) === detectedMove.from
                            );

                        const toRow = Number(
                            detectedMove.to.slice(1)
                        );

                        const toCol = "ABCDEFGHI".indexOf(
                            detectedMove.to[0]
                        );

                        const fromRow = Number(
                            detectedMove.from.slice(1)
                        );

                        const fromCol = "ABCDEFGHI".indexOf(
                            detectedMove.from[0]
                        );

                        setLastMove({
                            from: {
                                row: 10 - fromRow,
                                col: fromCol
                            },
                            to: {
                                row: 10 - toRow,
                                col: toCol
                            }
                        });

                        if (source !== "move") {
                            setMessage(
                                `Quân ${getSideName(detectedMove.color)} vừa đi ` +
                                `${detectedMove.from} → ${detectedMove.to}.`
                            );
                        }
                    } else {
                        setLastMove(null);
                    }
                }
            } else {
                // Trận đấu mới hoặc lần tải đầu tiên.
                setMoveHistory([]);
                setLastMove(null);
                setSelected(null);
                setGameAlert(null);
                alertKeyRef.current = null;
            }

            matchRef.current = nextMatch;
            setMatch(nextMatch);

            if (!previous || !isSameMatch) {
                setMessage(
                    `Trận đấu đã sẵn sàng. Đến lượt quân ${
                        getSideName(
                            String(nextMatch.currentTurn).toLowerCase()
                        )
                    }.`
                );
            }

            return true;
        },
        []
    );

    // --------------------------------------------------------
    // 6.4. LẤY DỮ LIỆU TỪ BACKEND
    // --------------------------------------------------------

    const refreshMatch = useCallback(async () => {
        if (pollInFlightRef.current) {
            return;
        }

        pollInFlightRef.current = true;

        try {
            const response = spectate
                ? await spectateMatch(roomCode)
                : await getMatch(roomCode);

            // Bỏ phản hồi nếu người dùng đã chuyển sang phòng khác.
            if (
                !mountedRef.current ||
                activeRoomRef.current !== roomCode
            ) {
                return;
            }

            applyServerMatch(response, "poll");
            setConnectionError("");
        } catch (error) {
            if (
                mountedRef.current &&
                activeRoomRef.current === roomCode
            ) {
                setConnectionError(
                    error.message || "Không thể đồng bộ trận đấu."
                );
            }
        } finally {
            pollInFlightRef.current = false;

            if (
                mountedRef.current &&
                activeRoomRef.current === roomCode
            ) {
                setLoading(false);
            }
        }
    }, [roomCode, spectate, applyServerMatch]);

    // --------------------------------------------------------
    // 6.4b. NHẬN CẬP NHẬT TRẬN ĐẤU REALTIME QUA WEBSOCKET
    // --------------------------------------------------------

    const handleRealtimeMatch = useCallback(
        payload => {
            if (!payload || !mountedRef.current) return;

            if (payload.eventType === "PLAYER_DISCONNECTED") {
                setDisconnectNotice({
                    playerColor: payload.playerColor,
                    remainingSeconds: Number(payload.graceSeconds) || 60
                });
                return;
            }

            if (payload.eventType === "PLAYER_RECONNECTED") {
                setDisconnectNotice(null);
                setMessage("Đối thủ đã kết nối lại trận đấu.");
                return;
            }

            if (payload.match) {
                applyServerMatch(payload.match, "ws");
                if (payload.message) {
                    setMessage(payload.message);
                }
                if (payload.match.matchStatus !== "PLAYING") {
                    setDisconnectNotice(null);
                }
            }
        },
        [applyServerMatch]
    );

    useRoomRealtime(
        roomCode ? `/topic/rooms/${roomCode.toUpperCase()}/match` : null,
        handleRealtimeMatch,
        Boolean(roomCode)
    );

    // Đếm ngược thời gian chờ kết nối lại khi đối thủ mất mạng
    useEffect(() => {
        if (!disconnectNotice) return undefined;
        const id = window.setInterval(() => {
            setDisconnectNotice(prev => {
                if (!prev || prev.remainingSeconds <= 1) return null;
                return { ...prev, remainingSeconds: prev.remainingSeconds - 1 };
            });
        }, 1000);
        return () => window.clearInterval(id);
    }, [disconnectNotice]);

    // --------------------------------------------------------
    // 6.5. KHỞI TẠO VÀ ĐỒNG BỘ ĐỊNH KỲ
    // --------------------------------------------------------

    useEffect(() => {
        mountedRef.current = true;

        return () => {
            mountedRef.current = false;
        };
    }, []);

    useEffect(() => {
        activeRoomRef.current = roomCode;

        matchRef.current = null;

        setMatch(null);
        setSelected(null);
        setLastMove(null);
        setMoveHistory([]);

        setMessage("Đang kết nối trận đấu...");
        setConnectionError("");
        setLoading(true);
        setGameAlert(null);

        submittingRef.current = false;
        setSubmitting(false);

        alertKeyRef.current = null;
    }, [roomCode]);

    useEffect(() => {
        refreshMatch();

        const pollingId = window.setInterval(() => {
            // Fallback đồng bộ chậm 8s (cập nhật chính đã dùng WebSocket realtime).
            if (!submittingRef.current) {
                refreshMatch();
            }
        }, 8000);

        return () => {
            window.clearInterval(pollingId);
        };
    }, [refreshMatch]);

    // --------------------------------------------------------
    // 6.6. CẬP NHẬT ĐỒNG HỒ GIAO DIỆN
    // --------------------------------------------------------

    useEffect(() => {
        const clockId = window.setInterval(() => {
            setClockNow(Date.now());
        }, 250);

        return () => {
            window.clearInterval(clockId);
        };
    }, []);

    // --------------------------------------------------------
    // 7. XÁC ĐỊNH NGƯỜI CHƠI VÀ LƯỢT ĐI
    // --------------------------------------------------------

    const myColor = useMemo(() => {
        if (spectate || !match || !user?.id) {
            return null;
        }

        if (Number(user.id) === Number(match.redUserId)) {
            return "red";
        }

        if (Number(user.id) === Number(match.blackUserId)) {
            return "black";
        }

        return null;
    }, [match, user, spectate]);

    const board = match?.boardState ?? [];

    const turn = String(
        match?.currentTurn ?? "RED"
    ).toLowerCase();

    const isPlaying = match?.matchStatus === "PLAYING";
    const isGameOver = Boolean(match) && !isPlaying;

    // Trạng thái xác nhận đấu lại của hai người chơi.
    const redRematchRequested =
        Boolean(match?.redRematchRequested);

    const blackRematchRequested =
        Boolean(match?.blackRematchRequested);

    // Trạng thái xác nhận của bản thân.
    const myRematchRequested =
        myColor === "red"
            ? redRematchRequested
            : myColor === "black"
                ? blackRematchRequested
                : false;

    // Trạng thái xác nhận của đối thủ.
    const opponentRematchRequested =
        myColor === "red"
            ? blackRematchRequested
            : myColor === "black"
                ? redRematchRequested
                : false;

    const handleResign = async () => {
        if (!isPlaying || !myColor || actionSubmitting) return;
        if (!window.confirm("Bạn chắc chắn muốn đầu hàng trận đấu này?")) return;
        try {
            setActionSubmitting(true);
            const updated = await resignMatch(roomCode);
            applyServerMatch(updated, "action");
        } catch (err) {
            setMessage(err.message || "Không thể đầu hàng.");
        } finally {
            setActionSubmitting(false);
        }
    };

    const handleOfferDraw = async () => {
        if (!isPlaying || !myColor || actionSubmitting) return;
        try {
            setActionSubmitting(true);
            const updated = await offerDraw(roomCode);
            applyServerMatch(updated, "action");
            setMessage("Đã gửi lời đề nghị hòa cho đối thủ.");
        } catch (err) {
            setMessage(err.message || "Không thể gửi đề nghị hòa.");
        } finally {
            setActionSubmitting(false);
        }
    };

    const handleAcceptDraw = async () => {
        if (!isPlaying || !myColor || actionSubmitting) return;
        try {
            setActionSubmitting(true);
            const updated = await acceptDraw(roomCode);
            applyServerMatch(updated, "action");
        } catch (err) {
            setMessage(err.message || "Không thể chấp nhận hòa.");
        } finally {
            setActionSubmitting(false);
        }
    };

    const handleDeclineDraw = async () => {
        if (!isPlaying || !myColor || actionSubmitting) return;
        try {
            setActionSubmitting(true);
            const updated = await declineDraw(roomCode);
            applyServerMatch(updated, "action");
            setMessage("Đã từ chối / hủy đề nghị hòa.");
        } catch (err) {
            setMessage(err.message || "Không thể xử lý đề nghị hòa.");
        } finally {
            setActionSubmitting(false);
        }
    };

    const handleOfferUndo = async () => {
        if (!isPlaying || !myColor || actionSubmitting) return;
        try {
            setActionSubmitting(true);
            const updated = await offerUndo(roomCode);
            applyServerMatch(updated, "action");
            setMessage("Đã gửi yêu cầu xin đi lại cho đối thủ.");
        } catch (err) {
            setMessage(err.message || "Không thể gửi yêu cầu xin đi lại.");
        } finally {
            setActionSubmitting(false);
        }
    };

    const handleAcceptUndo = async () => {
        if (!isPlaying || !myColor || actionSubmitting) return;
        try {
            setActionSubmitting(true);
            const updated = await acceptUndo(roomCode);
            applyServerMatch(updated, "action");
            setMessage("Đã đồng ý cho đối thủ đi lại nước vừa đánh.");
        } catch (err) {
            setMessage(err.message || "Không thể duyệt yêu cầu đi lại.");
        } finally {
            setActionSubmitting(false);
        }
    };

    const handleDeclineUndo = async () => {
        if (!isPlaying || !myColor || actionSubmitting) return;
        try {
            setActionSubmitting(true);
            const updated = await declineUndo(roomCode);
            applyServerMatch(updated, "action");
            setMessage("Đã từ chối / hủy yêu cầu xin đi lại.");
        } catch (err) {
            setMessage(err.message || "Không thể xử lý yêu cầu xin đi lại.");
        } finally {
            setActionSubmitting(false);
        }
    };

    const handleAbortMatch = async () => {
        if (!isPlaying || !myColor || actionSubmitting) return;
        if (!window.confirm("Hủy trận đấu này (không tính ELO)?")) return;
        try {
            setActionSubmitting(true);
            const updated = await abortMatch(roomCode);
            applyServerMatch(updated, "action");
        } catch (err) {
            setMessage(err.message || "Không thể hủy trận.");
        } finally {
            setActionSubmitting(false);
        }
    };

    const handleSaveOnlineGame = async () => {
        if (!match) return;
        try {
            setSaveNotice("");
            const name = `Trận #${match.id} (${match.redUsername} vs ${match.blackUsername})`;
            await createSavedGame({
                saveName: name.slice(0, 100),
                gameMode: "ONLINE",
                currentTurn: match.currentTurn || "RED",
                boardState: match.boardState,
                lastMove: lastMove || null,
                moveHistory: moveHistory,
                aiDifficulty: null,
                matchId: match.id
            });
            setSaveNotice("Đã lưu ván cờ lên máy chủ!");
        } catch (err) {
            setSaveNotice(err.message || "Không thể lưu ván cờ.");
        }
    };

    // Gửi yêu cầu đấu lại lên Backend.
    const handleRequestRematch = async () => {
        if (
            !isGameOver ||
            !myColor ||
            myRematchRequested ||
            rematchSubmitting
        ) {
            return;
        }

        setRematchSubmitting(true);
        setConnectionError("");

        try {
            const response = await requestRematch(roomCode);

            // Bỏ qua phản hồi nếu người dùng đã chuyển sang phòng khác.
            if (
                !mountedRef.current ||
                activeRoomRef.current !== roomCode
            ) {
                return;
            }

            applyServerMatch(response, "rematch");

            const updatedMatch =
                response?.match ??
                response?.data?.match ??
                response?.data ??
                response;

            if (updatedMatch?.matchStatus === "PLAYING") {
                setMessage(
                    "Cả hai đã đồng ý. Trận đấu mới bắt đầu!"
                );
            } else {
                setMessage(
                    "Đã ghi nhận yêu cầu đấu lại. Đang chờ đối thủ xác nhận."
                );
            }

            setGameAlert(null);
        } catch (error) {
            setConnectionError(
                error.message || "Không thể gửi yêu cầu đấu lại."
            );
        } finally {
            if (
                mountedRef.current &&
                activeRoomRef.current === roomCode
            ) {
                setRematchSubmitting(false);
            }
        }
    };

    // --------------------------------------------------------
    // 8. TÍNH THỜI GIAN CÒN LẠI
    // --------------------------------------------------------

    const turnStartedAt = parseServerTimestamp(
        match?.turnStartedAt
    );

    const elapsedMs = Number.isFinite(turnStartedAt)
        ? Math.max(0, clockNow - turnStartedAt)
        : 0;

    const initialTimeMs =
        Number(match?.initialTimeSeconds ?? 600) * 1000;

    const redBaseMs = Number(
        match?.redRemainingMs ?? initialTimeMs
    );

    const blackBaseMs = Number(
        match?.blackRemainingMs ?? initialTimeMs
    );

    const redRemainingMs = Math.max(
        0,
        redBaseMs - (
            turn === "red" && isPlaying
                ? elapsedMs
                : 0
        )
    );

    const blackRemainingMs = Math.max(
        0,
        blackBaseMs - (
            turn === "black" && isPlaying
                ? elapsedMs
                : 0
        )
    );

    // Đồng hồ đếm ngược 15 giây mỗi lượt (BAN-29, BAN-30)
    const turnLimitSeconds = Number(match?.turnLimitSeconds ?? 15);
    const turnRemainingSeconds = isPlaying
        ? Math.ceil(Math.max(0, turnLimitSeconds * 1000 - elapsedMs) / 1000)
        : 0;

    // Lưu ý: Đồng hồ chỉ hiển thị.
    // Backend chịu trách nhiệm xác định hết giờ.
    const canInteract =
        isPlaying &&
        myColor === turn &&
        !submitting;

    // --------------------------------------------------------
    // 9. KIỂM TRA CHIẾU TƯỚNG
    // --------------------------------------------------------

    const isCurrentSideInCheck = useMemo(() => {
        if (!isPlaying || board.length !== 10) {
            return false;
        }

        return isGeneralInCheck(board, turn);
    }, [board, turn, isPlaying]);

    // --------------------------------------------------------
    // 10. TÍNH NƯỚC ĐI HỢP LỆ
    // --------------------------------------------------------

    const possibleMoves = useMemo(() => {
        if (!selected || !canInteract) {
            return [];
        }

        const piece = board[selected.row]?.[selected.col];

        if (!piece || piece.color !== myColor) {
            return [];
        }

        return getLegalMoves(
            board,
            selected.row,
            selected.col
        );
    }, [board, selected, canInteract, myColor]);

    // --------------------------------------------------------
    // 11. GỬI NƯỚC ĐI LÊN BACKEND
    // --------------------------------------------------------

    const submitMove = useCallback(async (from, to) => {
        if (submittingRef.current) {
            return;
        }

        submittingRef.current = true;
        setSubmitting(true);
        setSelected(null);

        setMessage("Đang gửi nước đi lên Server...");

        try {
            const response = await makeMove(roomCode, {
                fromRow: from.row,
                fromCol: from.col,
                toRow: to.row,
                toCol: to.col
            });

            if (activeRoomRef.current !== roomCode) {
                return;
            }

            const updated = applyServerMatch(response, "move");

            if (updated) {
                setConnectionError("");
                setMessage("Nước đi đã được Server chấp nhận.");
            } else {
                await refreshMatch();
            }
        } catch (error) {
            if (activeRoomRef.current === roomCode) {
                setMessage(
                    error.message || "Không thể thực hiện nước đi."
                );

                await refreshMatch();
            }
        } finally {
            submittingRef.current = false;

            if (
                mountedRef.current &&
                activeRoomRef.current === roomCode
            ) {
                setSubmitting(false);
            }
        }
    }, [roomCode, applyServerMatch, refreshMatch]);

    // --------------------------------------------------------
    // 12. XỬ LÝ CHỌN QUÂN VÀ DI CHUYỂN
    // --------------------------------------------------------

    const handleSquareClick = (row, col) => {
        if (!isPlaying) {
            setMessage("Trận đấu đã kết thúc.");
            return;
        }

        if (!myColor) {
            setMessage(
                "Tài khoản hiện tại không thuộc trận đấu này."
            );
            return;
        }

        if (turn !== myColor) {
            setMessage("Chưa đến lượt của bạn.");
            return;
        }

        if (submittingRef.current) {
            return;
        }

        const clickedPiece = board[row]?.[col];

        // Bỏ chọn quân nếu nhấn lại đúng vị trí.
        if (
            selected &&
            selected.row === row &&
            selected.col === col
        ) {
            setSelected(null);
            setMessage("Đã bỏ chọn quân cờ.");
            return;
        }

        // Chọn hoặc đổi sang một quân khác cùng màu.
        if (clickedPiece?.color === myColor) {
            setSelected({ row, col });

            const moves = getLegalMoves(board, row, col);

            if (moves.length > 0) {
                setMessage(
                    `Đã chọn quân ${clickedPiece.label}. ` +
                    `Có ${moves.length} nước đi hợp lệ.`
                );
            } else {
                setMessage(
                    `Quân ${clickedPiece.label} hiện không có nước đi hợp lệ.`
                );
            }

            return;
        }

        // Nếu đã chọn quân, kiểm tra ô đích.
        if (selected) {
            const isValidDestination = possibleMoves.some(
                move =>
                    move.row === row &&
                    move.col === col
            );

            if (isValidDestination) {
                submitMove(selected, { row, col });
                return;
            }

            setMessage(
                "Nước đi không hợp lệ. Hãy chọn vị trí được đánh dấu."
            );

            return;
        }

        setMessage("Hãy chọn một quân cờ của bạn.");
    };

    // --------------------------------------------------------
    // 13. XÁC ĐỊNH KẾT QUẢ TRẬN ĐẤU
    // --------------------------------------------------------

    const winnerName = useMemo(() => {
        if (!match) {
            return "";
        }

        const status = match.matchStatus;

        if (status === "RED_WON") {
            return "Quân Đỏ chiến thắng!";
        }

        if (status === "BLACK_WON") {
            return "Quân Đen chiến thắng!";
        }

        if (status === "DRAW") {
            return "Ván cờ hòa.";
        }

        if (status === "ABORTED" || status === "CANCELLED") {
            return "Trận đấu đã bị hủy.";
        }

        const winnerUserId = match.winnerUserId;

        if (winnerUserId != null) {
            if (Number(winnerUserId) === Number(match.redUserId)) {
                return "Quân Đỏ chiến thắng!";
            }

            if (Number(winnerUserId) === Number(match.blackUserId)) {
                return "Quân Đen chiến thắng!";
            }
        }

        const winnerColor = normalizeColor(
            match.winnerColor ?? match.winnerSide
        );

        if (winnerColor === "red") {
            return "Quân Đỏ chiến thắng!";
        }

        if (winnerColor === "black") {
            return "Quân Đen chiến thắng!";
        }

        if (status === "TIMEOUT") {
            if (Number(match.redRemainingMs) <= 0) {
                return "Quân Đen chiến thắng do quân Đỏ hết thời gian!";
            }

            if (Number(match.blackRemainingMs) <= 0) {
                return "Quân Đỏ chiến thắng do quân Đen hết thời gian!";
            }

            return "Trận đấu kết thúc do hết thời gian.";
        }

        if (status === "PLAYING") {
            return "";
        }

        return "Trận đấu đã kết thúc.";
    }, [match]);

    const getStatusText = () => {
        if (!isPlaying) {
            if (match?.matchStatus === "TIMEOUT") {
                return "Hết thời gian";
            }

            return "Đã kết thúc";
        }

        if (isCurrentSideInCheck) {
            return `Quân ${getSideName(turn)} đang bị chiếu`;
        }

        if (submitting) {
            return "Đang gửi nước đi...";
        }

        return turn === myColor
            ? "Đến lượt bạn"
            : "Đang chờ đối thủ";
    };

    const matchStatusLabel = isPlaying
        ? "Đang diễn ra"
        : match?.matchStatus === "TIMEOUT"
            ? "Hết thời gian"
            : "Đã kết thúc";

    // --------------------------------------------------------
    // 14. HIỂN THỊ THÔNG BÁO KHI TRẬN ĐẤU KẾT THÚC
    // --------------------------------------------------------

    useEffect(() => {
        if (!match || isPlaying) {
            return;
        }

        const alertKey = `${match.id}-${match.matchStatus}`;

        if (alertKeyRef.current === alertKey) {
            return;
        }

        alertKeyRef.current = alertKey;

        const reasonLabel = match.endReason
            ? END_REASON_TEXT[match.endReason] || match.endReason
            : "";

        setGameAlert({
            type: "finished",
            title: "TRẬN ĐẤU KẾT THÚC!",
            text: reasonLabel
                ? `${winnerName || "Ván cờ đã kết thúc."} (${reasonLabel})`
                : winnerName || "Ván cờ đã kết thúc."
        });
    }, [
        match,
        isPlaying,
        winnerName
    ]);

    // --------------------------------------------------------
    // 15. GOM LỊCH SỬ THÀNH TỪNG LƯỢT ĐỎ - ĐEN
    // --------------------------------------------------------

    const movePairs = useMemo(() => {
        const groups = new Map();

        for (const move of moveHistory) {
            const roundNumber = Math.ceil(move.number / 2);

            if (!groups.has(roundNumber)) {
                groups.set(roundNumber, {
                    number: roundNumber,
                    red: null,
                    black: null
                });
            }

            const pair = groups.get(roundNumber);

            if (move.color === "red") {
                pair.red = move;
            } else {
                pair.black = move;
            }
        }

        return Array.from(groups.values())
            .sort((a, b) => a.number - b.number);
    }, [moveHistory]);

    // Tự động cuộn đến nước đi mới nhất.
    useEffect(() => {
        if (moveHistoryListRef.current) {
            moveHistoryListRef.current.scrollTop =
                moveHistoryListRef.current.scrollHeight;
        }
    }, [moveHistory.length]);

    // --------------------------------------------------------
    // 16. HIỂN THỊ TRẠNG THÁI TẢI
    // --------------------------------------------------------

    if (loading) {
        return (
            <p className="room-message" role="status">
                Đang tải dữ liệu trận đấu...
            </p>
        );
    }

    if (!match) {
        return (
            <div className="room-feedback" role="alert">
                {connectionError || "Không tìm thấy dữ liệu trận đấu."}
            </div>
        );
    }

    // --------------------------------------------------------
    // 17. GIAO DIỆN BÀN CỜ ONLINE
    // --------------------------------------------------------

    // Góc nhìn hiển thị: phe Đen lật 180° (Đen ở dưới, Đỏ ở trên); Đỏ / người xem mặc định (Đỏ ở dưới, Đen ở trên)
    const viewerColor = myColor === "black" ? "black" : "red";

    // Quy đổi tọa độ highlight sang tọa độ hiển thị (viewRow, viewCol) bằng toViewCoord
    const selectedView = selected
        ? toViewCoord(selected.row, selected.col, viewerColor)
        : null;

    const lastMoveFromView = lastMove?.from
        ? toViewCoord(lastMove.from.row, lastMove.from.col, viewerColor)
        : null;

    const lastMoveToView = lastMove?.to
        ? toViewCoord(lastMove.to.row, lastMove.to.col, viewerColor)
        : null;

    const possibleMoveViewSet = new Set(
        possibleMoves.map(move => {
            const v = toViewCoord(move.row, move.col, viewerColor);
            return `${v.row}-${v.col}`;
        })
    );

    const blackPlayerPanel = (
        <PlayerInfo
            side="black"
            name={
                match.blackDisplayName ||
                match.blackUsername ||
                "Đối thủ"
            }
            username={match.blackUsername}
            avatarUrl={match.blackAvatarUrl}
            description={
                `${myColor === "black" ? "Bạn" : "Đối thủ"} • Quân Đen • ELO ${match.blackElo ?? 1200}${
                    match.blackRatingChange != null
                        ? ` (${match.blackRatingChange >= 0 ? "+" : ""}${match.blackRatingChange})`
                        : ""
                }`
            }
            symbol="將"
            isActive={turn === "black" && isPlaying}
            isGameOver={isGameOver}
            clockValue={formatClock(blackRemainingMs)}
            clockStatusText={
                !isPlaying
                    ? "Đã kết thúc"
                    : turn === "black"
                        ? "Đang đếm ngược"
                        : "Tạm dừng"
            }
        />
    );

    const redPlayerPanel = (
        <PlayerInfo
            side="red"
            name={
                match.redDisplayName ||
                match.redUsername ||
                "Người chơi"
            }
            username={match.redUsername}
            avatarUrl={match.redAvatarUrl}
            description={
                `${myColor === "red" ? "Bạn" : "Đối thủ"} • Quân Đỏ • ELO ${match.redElo ?? 1200}${
                    match.redRatingChange != null
                        ? ` (${match.redRatingChange >= 0 ? "+" : ""}${match.redRatingChange})`
                        : ""
                }`
            }
            symbol="帥"
            isActive={turn === "red" && isPlaying}
            isGameOver={isGameOver}
            clockValue={formatClock(redRemainingMs)}
            clockStatusText={
                !isPlaying
                    ? "Đã kết thúc"
                    : turn === "red"
                        ? "Đang đếm ngược"
                        : "Tạm dừng"
            }
        />
    );

    return (
        <section className="chess-game-layout">

            {/* ================================================
                KHU VỰC BÀN CỜ
            ================================================= */}

            <div className="chess-board-column">

                {spectate && (
                    <div className="spectator-banner">
                        👁 Bạn đang xem trực tiếp trận đấu (chế độ chỉ xem)
                    </div>
                )}

                {disconnectNotice && isPlaying && (
                    <div className="disconnect-banner" role="alert">
                        ⚠ {disconnectNotice.playerColor === "RED" ? "Quân Đỏ" : "Quân Đen"} bị mất kết nối!
                        Tự động xử thua sau {disconnectNotice.remainingSeconds}s nếu không kết nối lại.
                    </div>
                )}

                {/* ĐỐI THỦ Ở PHÍA TRÊN */}
                {viewerColor === "black" ? redPlayerPanel : blackPlayerPanel}

                {/* KHUNG BÀN CỜ */}
                <div className="xiangqi-board-frame">
                    <div className="xiangqi-board">

                        <BoardLines />

                        {/* 90 GIAO ĐIỂM - RENDER THEO TỌA ĐỘ HIỂN THỊ (viewRow, viewCol) */}
                        <div className="board-points">
                            {Array.from({ length: BOARD_ROWS }, (_, viewRow) =>
                                Array.from({ length: BOARD_COLS }, (_, viewCol) => {
                                    // Chuyển ngược về tọa độ chuẩn (row, col) để đọc board & gửi server
                                    const { row, col } = toBoardCoord(
                                        viewRow,
                                        viewCol,
                                        viewerColor
                                    );
                                    const piece = board[row]?.[col] ?? null;

                                    const isSelected =
                                        selectedView?.row === viewRow &&
                                        selectedView?.col === viewCol;

                                    const isLastMove = Boolean(
                                        (lastMoveFromView?.row === viewRow &&
                                            lastMoveFromView?.col === viewCol) ||
                                        (lastMoveToView?.row === viewRow &&
                                            lastMoveToView?.col === viewCol)
                                    );

                                    const isPossibleMove = possibleMoveViewSet.has(
                                        `${viewRow}-${viewCol}`
                                    );

                                    return (
                                        <ChessSquare
                                            key={`${viewRow}-${viewCol}`}
                                            row={row}
                                            col={col}
                                            viewerColor={viewerColor}
                                            piece={piece}
                                            isSelected={isSelected}
                                            isLastMove={isLastMove}
                                            isPossibleMove={isPossibleMove}
                                            onClick={() =>
                                                handleSquareClick(row, col)
                                            }
                                        />
                                    );
                                })
                            )}
                        </div>
                    </div>
                </div>

                {/* NGƯỜI CHƠI HIỆN TẠI Ở PHÍA DƯỚI */}
                {viewerColor === "black" ? blackPlayerPanel : redPlayerPanel}

            </div>

            {/* ================================================
                BẢNG THÔNG TIN TRẬN ĐẤU
            ================================================= */}

            <aside className="game-info-panel">

                <span className="section-label">
                    ONLINE XIANGQI
                </span>

                <h2>Thông tin trận đấu</h2>

                {/* TRẠNG THÁI */}
                <div
                    className={`game-status-message ${
                        isCurrentSideInCheck ? "check-warning" : ""
                    }`}
                    role="status"
                >
                    {winnerName || message}
                </div>

                {/* LỖI KẾT NỐI */}
                {connectionError && (
                    <p className="room-feedback" role="alert">
                        {connectionError}
                    </p>
                )}

                {/* THÔNG TIN PHÒNG */}
                <div className="match-info-card">
                    <h3>Thiết lập trận đấu</h3>

                    <div className="match-info-row">
                        <span>Chế độ</span>
                        <strong>Chơi trực tuyến</strong>
                    </div>

                    <div className="match-info-row">
                        <span>Mã phòng</span>
                        <strong>{roomCode}</strong>
                    </div>

                    <div className="match-info-row">
                        <span>Match ID</span>
                        <strong>{match.id}</strong>
                    </div>

                    <div className="match-info-row">
                        <span>Người chơi</span>
                        <strong>2 kỳ thủ</strong>
                    </div>

                    <div className="match-info-row">
                        <span>Lượt hiện tại</span>
                        <strong>
                            {isPlaying
                                ? `Quân ${getSideName(turn)} ${
                                    turn === myColor
                                        ? "(Bạn)"
                                        : "(Đối thủ)"
                                }`
                                : "Đã kết thúc"}
                        </strong>
                    </div>

                    {isPlaying && (
                        <div className="match-info-row">
                            <span>Đếm ngược lượt</span>
                            <strong
                                style={{
                                    color: turnRemainingSeconds <= 5 ? "#ff6b6b" : "#f6d57a"
                                }}
                            >
                                ⏱ {turnRemainingSeconds}s / {turnLimitSeconds}s
                            </strong>
                        </div>
                    )}

                    <div className="match-info-row">
                        <span>Số nước đi</span>
                        <strong>{match.moveCount ?? 0}</strong>
                    </div>

                    <div className="match-info-row">
                        <span>Thời gian ban đầu</span>
                        <strong>
                            {Math.floor(
                                Number(match.initialTimeSeconds ?? 600) / 60
                            )} phút / người
                        </strong>
                    </div>

                    <div className="match-info-row">
                        <span>Trạng thái</span>
                        <strong>{matchStatusLabel}</strong>
                    </div>

                    <div className="match-info-row">
                        <span>Màu quân của bạn</span>
                        <strong>
                            {myColor
                                ? `Quân ${getSideName(myColor)}`
                                : "Không xác định"}
                        </strong>
                    </div>
                </div>

                {/* ============================================
                    ĐIỀU KHIỂN TRẬN ĐẤU (ĐẦU HÀNG / HÒA / HỦY / LƯU)
                ============================================ */}

                {!spectate && myColor && (
                    <div className="match-actions-panel">
                        {isPlaying &&
                            match.drawOfferedBy &&
                            match.drawOfferedBy.toLowerCase() !== myColor && (
                                <div className="draw-offer-banner">
                                    <strong>Đối thủ đề nghị hòa cờ!</strong>
                                    <div className="match-actions-row">
                                        <button
                                            type="button"
                                            className="feature-btn success"
                                            disabled={actionSubmitting}
                                            onClick={handleAcceptDraw}
                                        >
                                            ✓ Đồng ý hòa
                                        </button>
                                        <button
                                            type="button"
                                            className="feature-btn danger"
                                            disabled={actionSubmitting}
                                            onClick={handleDeclineDraw}
                                        >
                                            ✕ Từ chối
                                        </button>
                                    </div>
                                </div>
                            )}

                        {isPlaying &&
                            match.undoOfferedBy &&
                            match.undoOfferedBy.toLowerCase() !== myColor && (
                                <div className="draw-offer-banner">
                                    <strong>Đối thủ xin đi lại nước vừa đánh!</strong>
                                    <div className="match-actions-row">
                                        <button
                                            type="button"
                                            className="feature-btn success"
                                            disabled={actionSubmitting}
                                            onClick={handleAcceptUndo}
                                        >
                                            ✓ Đồng ý đi lại
                                        </button>
                                        <button
                                            type="button"
                                            className="feature-btn danger"
                                            disabled={actionSubmitting}
                                            onClick={handleDeclineUndo}
                                        >
                                            ✕ Từ chối
                                        </button>
                                    </div>
                                </div>
                            )}

                        {isPlaying && (
                            <div className="match-actions-row">
                                {match.undoOfferedBy &&
                                match.undoOfferedBy.toLowerCase() === myColor ? (
                                    <button
                                        type="button"
                                        className="feature-btn"
                                        disabled={actionSubmitting}
                                        onClick={handleDeclineUndo}
                                    >
                                        Hủy xin đi lại
                                    </button>
                                ) : (
                                    (match.moveCount ?? 0) > 0 &&
                                    turn !== myColor && (
                                        <button
                                            type="button"
                                            className="feature-btn"
                                            disabled={actionSubmitting}
                                            onClick={handleOfferUndo}
                                        >
                                            ↩ Xin đi lại
                                        </button>
                                    )
                                )}

                                {match.drawOfferedBy &&
                                match.drawOfferedBy.toLowerCase() === myColor ? (
                                    <button
                                        type="button"
                                        className="feature-btn"
                                        disabled={actionSubmitting}
                                        onClick={handleDeclineDraw}
                                    >
                                        Hủy cầu hòa
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        className="feature-btn"
                                        disabled={actionSubmitting}
                                        onClick={handleOfferDraw}
                                    >
                                        🤝 Cầu hòa
                                    </button>
                                )}

                                {(match.moveCount ?? 0) <= 2 && (
                                    <button
                                        type="button"
                                        className="feature-btn"
                                        disabled={actionSubmitting}
                                        onClick={handleAbortMatch}
                                    >
                                        ⛔ Hủy trận
                                    </button>
                                )}

                                <button
                                    type="button"
                                    className="feature-btn danger"
                                    disabled={actionSubmitting}
                                    onClick={handleResign}
                                >
                                    🏳 Đầu hàng
                                </button>
                            </div>
                        )}

                        <div className="match-actions-row">
                            <button
                                type="button"
                                className="feature-btn"
                                onClick={handleSaveOnlineGame}
                            >
                                💾 Lưu ván lên máy chủ
                            </button>
                        </div>

                        {saveNotice && (
                            <small style={{ color: "#f6d57a" }}>{saveNotice}</small>
                        )}
                    </div>
                )}

                {/* ============================================
                    TRẠNG THÁI ĐẤU LẠI
                ============================================ */}

                {isGameOver && myColor && (
                    <div className="match-info-card rematch-panel">
                        <h3>Đấu lại</h3>

                        <p>
                            {opponentRematchRequested
                                ? "Đối thủ đã đồng ý đấu lại. Bạn có muốn tiếp tục?"
                                : "Cả hai người chơi cần xác nhận để bắt đầu ván mới."}
                        </p>

                        <div className="match-info-row">
                            <span>Quân Đỏ</span>
                            <strong>
                                {redRematchRequested
                                    ? "Đã đồng ý"
                                    : "Chưa xác nhận"}
                            </strong>
                        </div>

                        <div className="match-info-row">
                            <span>Quân Đen</span>
                            <strong>
                                {blackRematchRequested
                                    ? "Đã đồng ý"
                                    : "Chưa xác nhận"}
                            </strong>
                        </div>

                        {myRematchRequested ? (
                            <p role="status">
                                <strong>Đã gửi xác nhận.</strong>
                                <br />
                                Đang chờ đối thủ đồng ý đấu lại...
                            </p>
                        ) : (
                            <button
                                type="button"
                                className="game-alert-button"
                                disabled={rematchSubmitting}
                                onClick={handleRequestRematch}
                            >
                                {rematchSubmitting
                                    ? "ĐANG GỬI..."
                                    : opponentRematchRequested
                                        ? "ĐỒNG Ý ĐẤU LẠI"
                                        : "ĐỀ NGHỊ ĐẤU LẠI"}
                            </button>
                        )}
                    </div>
                )}

                {/* ============================================
                    LỊCH SỬ NƯỚC ĐI
                ============================================ */}

                <div className="move-history-section">

                    <div className="move-history-heading">
                        <h3>Lịch sử nước đi</h3>

                        <span className="move-history-count">
                            {match.moveCount ?? 0} nước
                        </span>
                    </div>

                    {moveHistory.length === 0 ? (
                        <div className="empty-history">
                            <span className="empty-history-icon">
                                ♟
                            </span>

                            <p>
                                {Number(match.moveCount ?? 0) === 0
                                    ? "Chưa có nước đi nào."
                                    : "Trận đấu đã có nước đi trước khi bạn mở màn hình."}
                            </p>

                            <small>
                                {Number(match.moveCount ?? 0) === 0
                                    ? "Các nước đi mới sẽ xuất hiện tại đây."
                                    : "Lịch sử chi tiết hiện chỉ được ghi nhận từ lúc màn hình này bắt đầu đồng bộ."}
                            </small>
                        </div>
                    ) : (
                        <ol
                            className="move-history-list"
                            ref={moveHistoryListRef}
                            aria-label="Lịch sử nước đi"
                            aria-live="polite"
                            aria-relevant="additions"
                        >
                            {movePairs.map(pair => {
                                const latestMove =
                                    moveHistory[moveHistory.length - 1];

                                const isLatestPair =
                                    pair.number === Math.ceil(
                                        Number(match.moveCount ?? 0) / 2
                                    );

                                return (
                                    <li
                                        key={pair.number}
                                        className="move-history-round"
                                    >
                                        <div className="move-history-round-number">
                                            Lượt {pair.number}
                                        </div>

                                        <div className="move-history-round-content">

                                            {/* NƯỚC ĐỎ */}
                                            {pair.red && (
                                                <div
                                                    className={`move-history-item history-red ${
                                                        pair.red.id === latestMove?.id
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

                                                    {pair.red.id === latestMove?.id && (
                                                        <span className="history-latest-label">
                                                            Mới nhất
                                                        </span>
                                                    )}
                                                </div>
                                            )}

                                            {/* NƯỚC ĐEN */}
                                            {pair.black && (
                                                <div
                                                    className={`move-history-item history-black ${
                                                        pair.black.id === latestMove?.id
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

                                                    {pair.black.id === latestMove?.id && (
                                                        <span className="history-latest-label">
                                                            Mới nhất
                                                        </span>
                                                    )}
                                                </div>
                                            )}

                                            {/* CHỜ NƯỚC ĐI TIẾP THEO */}
                                            {isLatestPair &&
                                                isPlaying &&
                                                (!pair.red || !pair.black) && (
                                                    <div className="move-history-waiting">
                                                        Đang chờ quân {getSideName(turn)} di chuyển...
                                                    </div>
                                                )}
                                        </div>
                                    </li>
                                );
                            })}
                        </ol>
                    )}
                </div>

                {/* ============================================
                    HƯỚNG DẪN
                ============================================ */}

                <div className="board-instruction">
                    <h3>Hướng dẫn</h3>

                    <p>1. Chọn quân cờ đúng lượt của bạn.</p>
                    <p>2. Chọn vị trí được đánh dấu.</p>
                    <p>3. Không để Tướng của mình bị chiếu.</p>
                    <p>4. Nước đi sẽ được Backend kiểm tra.</p>
                    <p>5. Bàn cờ tự động đồng bộ với đối thủ.</p>
                </div>

                <div className="board-rule-note">
                    Trận đấu trực tuyến sử dụng Backend để xác nhận
                    nước đi, quản lý lượt chơi và đồng hồ. Không thể
                    tự đặt lại bàn cờ trong khi trận đấu đang diễn ra.
                </div>
            </aside>

            {/* ================================================
                THÔNG BÁO KẾT THÚC TRẬN
            ================================================= */}

            {gameAlert && (
                <div className="game-alert-overlay">
                    <div className="game-alert-modal game-alert-finished">

                        <div className="game-alert-icon">
                            🏆
                        </div>

                        <span className="game-alert-brand">
                            KỲ ĐẠO TRANH HÙNG
                        </span>

                        <h2>{gameAlert.title}</h2>

                        <p>{gameAlert.text}</p>

                        {isGameOver && myColor && (
                            <button
                                type="button"
                                className="game-alert-button"
                                disabled={myRematchRequested || rematchSubmitting}
                                onClick={handleRequestRematch}
                            >
                                {myRematchRequested
                                    ? "ĐANG CHỜ ĐỐI THỦ"
                                    : rematchSubmitting
                                        ? "ĐANG GỬI..."
                                        : opponentRematchRequested
                                            ? "ĐỒNG Ý ĐẤU LẠI"
                                            : "ĐỀ NGHỊ ĐẤU LẠI"}
                            </button>
                        )}

                        <button
                            type="button"
                            className="game-alert-button"
                            onClick={() => setGameAlert(null)}
                        >
                            ĐÃ HIỂU
                        </button>
                    </div>
                </div>
            )}
        </section>
    );
}

export default OnlineChessBoard;