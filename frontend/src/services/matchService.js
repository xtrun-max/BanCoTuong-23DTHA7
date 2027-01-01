import { apiRequest } from "./apiClient";

// ============================================================
// 1. LẤY TRẠNG THÁI TRẬN ĐẤU / XEM TRỰC TIẾP
// ============================================================

export function getMatch(roomCode) {
    return apiRequest(
        `/api/rooms/${encodeURIComponent(roomCode)}/match`
    );
}

export function spectateMatch(roomCode) {
    return apiRequest(
        `/api/rooms/${encodeURIComponent(roomCode)}/spectate`
    );
}

// ============================================================
// 2. GỬI NƯỚC ĐI LÊN BACKEND
// ============================================================

export function makeMove(roomCode, move) {
    return apiRequest(
        `/api/rooms/${encodeURIComponent(roomCode)}/moves`,
        {
            method: "POST",
            body: JSON.stringify({
                fromRow: move.fromRow,
                fromCol: move.fromCol,
                toRow: move.toRow,
                toCol: move.toCol
            })
        }
    );
}

// ============================================================
// 3. ĐẤU LẠI, ĐẦU HÀNG, CẦU HÒA, HỦY TRẬN
// ============================================================

export function requestRematch(roomCode) {
    return apiRequest(
        `/api/rooms/${encodeURIComponent(roomCode)}/rematch`,
        { method: "POST" }
    );
}

export function resignMatch(roomCode) {
    return apiRequest(
        `/api/rooms/${encodeURIComponent(roomCode)}/resign`,
        { method: "POST" }
    );
}

export function offerDraw(roomCode) {
    return apiRequest(
        `/api/rooms/${encodeURIComponent(roomCode)}/draw-offer`,
        { method: "POST" }
    );
}

export function acceptDraw(roomCode) {
    return apiRequest(
        `/api/rooms/${encodeURIComponent(roomCode)}/draw-accept`,
        { method: "POST" }
    );
}

export function declineDraw(roomCode) {
    return apiRequest(
        `/api/rooms/${encodeURIComponent(roomCode)}/draw-decline`,
        { method: "POST" }
    );
}

export function offerUndo(roomCode) {
    return apiRequest(
        `/api/rooms/${encodeURIComponent(roomCode)}/undo-offer`,
        { method: "POST" }
    );
}

export function acceptUndo(roomCode) {
    return apiRequest(
        `/api/rooms/${encodeURIComponent(roomCode)}/undo-accept`,
        { method: "POST" }
    );
}

export function declineUndo(roomCode) {
    return apiRequest(
        `/api/rooms/${encodeURIComponent(roomCode)}/undo-decline`,
        { method: "POST" }
    );
}

export function abortMatch(roomCode) {
    return apiRequest(
        `/api/rooms/${encodeURIComponent(roomCode)}/abort`,
        { method: "POST" }
    );
}

// ============================================================
// 4. LỊCH SỬ TRẬN ĐẤU & XEM LẠI VÁN CỜ
// ============================================================

export function getMyMatchHistory(limit = 30) {
    return apiRequest(`/api/matches/me?limit=${encodeURIComponent(limit)}`);
}

export function getMatchDetail(matchId) {
    return apiRequest(`/api/matches/${encodeURIComponent(matchId)}`);
}

export function getMatchMoves(matchId) {
    return apiRequest(`/api/matches/${encodeURIComponent(matchId)}/moves`);
}
