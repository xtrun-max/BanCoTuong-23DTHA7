import { apiRequest } from "./apiClient";

// ========================================================
// 1. TẠO VÀ TÌM PHÒNG
// ========================================================

// Lấy danh sách phòng công khai đang chờ
export function getPublicRooms() {
    return apiRequest("/api/rooms");
}

// Lấy danh sách phòng công khai đang thi đấu (xem trực tiếp)
export function getLiveRooms() {
    return apiRequest("/api/rooms/live");
}

// Tạo phòng mới
export function createRoom(roomData) {
    return apiRequest("/api/rooms", {
        method: "POST",
        body: JSON.stringify({
            roomName: roomData.roomName,
            visibility: roomData.visibility,
            timeLimitSeconds: Number(roomData.timeLimitSeconds),
            incrementSeconds: Number(roomData.incrementSeconds),
            password: roomData.password || null
        })
    });
}

// Tìm phòng bằng mã
export function getRoom(roomCode) {
    return apiRequest(
        `/api/rooms/${encodeURIComponent(roomCode)}`
    );
}

// ========================================================
// 2. THAM GIA VÀ RỜI PHÒNG
// ========================================================

// Tham gia phòng bằng mã và mật khẩu nếu có
export function joinRoom(roomCode, password = null) {
    return apiRequest(
        `/api/rooms/${encodeURIComponent(roomCode)}/join`,
        {
            method: "POST",
            body: JSON.stringify({ password })
        }
    );
}

// Rời phòng
export function leaveRoom(roomCode) {
    return apiRequest(
        `/api/rooms/${encodeURIComponent(roomCode)}/leave`,
        { method: "POST" }
    );
}

// Đóng phòng
export function closeRoom(roomCode) {
    return apiRequest(
        `/api/rooms/${encodeURIComponent(roomCode)}/close`,
        { method: "POST" }
    );
}

// ========================================================
// 3. LOBBY VÀ TRẠNG THÁI SẴN SÀNG
// ========================================================

// Lấy thông tin lobby và danh sách thành viên
export function getRoomLobby(roomCode) {
    return apiRequest(
        `/api/rooms/${encodeURIComponent(roomCode)}/lobby`
    );
}

// Đánh dấu sẵn sàng hoặc hủy sẵn sàng
export function setRoomReady(roomCode, ready) {
    return apiRequest(
        `/api/rooms/${encodeURIComponent(roomCode)}/ready`,
        {
            method: "POST",
            body: JSON.stringify({ ready })
        }
    );
}

// Chủ phòng bắt đầu trận đấu
export function startRoomMatch(roomCode) {
    return apiRequest(
        `/api/rooms/${encodeURIComponent(roomCode)}/start`,
        { method: "POST" }
    );
}

// ========================================================
// 4. QUẢN LÝ THÀNH VIÊN
// ========================================================

// Chủ phòng loại thành viên
export function kickRoomMember(roomCode, userId) {
    return apiRequest(
        `/api/rooms/${encodeURIComponent(roomCode)}/members/${userId}`,
        { method: "DELETE" }
    );
}

// ========================================================
// 5. CHỈNH SỬA VÀ CẬP NHẬT PHÒNG
// ========================================================

// Chỉnh sửa thông tin phòng
export function updateRoom(roomCode, roomData) {
    return apiRequest(
        `/api/rooms/${encodeURIComponent(roomCode)}`,
        {
            method: "PATCH",
            body: JSON.stringify(roomData)
        }
    );
}

// ========================================================
// 6. LỜI MỜI
// ========================================================

// Lấy danh sách lời mời đang chờ
export function getPendingInvitations() {
    return apiRequest("/api/invitations/pending");
}

// Chấp nhận lời mời
export function acceptInvitation(invitationId) {
    return apiRequest(
        `/api/invitations/${invitationId}/accept`,
        { method: "POST" }
    );
}

// Từ chối lời mời
export function declineInvitation(invitationId) {
    return apiRequest(
        `/api/invitations/${invitationId}/decline`,
        { method: "POST" }
    );
}

// ========================================================
// 7. MỜI BẠN VÀO PHÒNG
// ========================================================

// Gửi lời mời người chơi vào phòng
export function createRoomInvitation(roomCode, inviteeUsername) {
    return apiRequest(
        `/api/rooms/${encodeURIComponent(roomCode)}/invitations`,
        {
            method: "POST",
            body: JSON.stringify({ inviteeUsername })
        }
    );
}