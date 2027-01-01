import { apiRequest } from "./apiClient";

// ========================================================
// 1. TÌM KIẾM NGƯỜI CHƠI
// ========================================================

export function searchUsers(keyword) {
    return apiRequest(
        `/api/users/search?q=${encodeURIComponent(keyword)}`
    );
}

// ========================================================
// 2. GỬI LỜI MỜI KẾT BẠN
// ========================================================

export function sendFriendRequest(username) {
    return apiRequest("/api/friends/requests", {
        method: "POST",
        body: JSON.stringify({ username })
    });
}

// ========================================================
// 3. LẤY DANH SÁCH BẠN BÈ
// ========================================================

export function getFriends() {
    return apiRequest("/api/friends");
}

// ========================================================
// 4. LẤY LỜI MỜI KẾT BẠN ĐẾN
// ========================================================

export function getIncomingFriendRequests() {
    return apiRequest("/api/friends/requests/incoming");
}

// ========================================================
// 5. LẤY LỜI MỜI KẾT BẠN ĐÃ GỬI
// ========================================================

export function getOutgoingFriendRequests() {
    return apiRequest("/api/friends/requests/outgoing");
}

// ========================================================
// 6. CHẤP NHẬN LỜI MỜI
// ========================================================

export function acceptFriendRequest(requestId) {
    return apiRequest(
        `/api/friends/requests/${requestId}/accept`,
        { method: "POST" }
    );
}

// ========================================================
// 7. TỪ CHỐI LỜI MỜI
// ========================================================

export function declineFriendRequest(requestId) {
    return apiRequest(
        `/api/friends/requests/${requestId}/decline`,
        { method: "POST" }
    );
}

// ========================================================
// 8. HỦY LỜI MỜI ĐÃ GỬI
// ========================================================

export function cancelFriendRequest(requestId) {
    return apiRequest(
        `/api/friends/requests/${requestId}`,
        { method: "DELETE" }
    );
}

// ========================================================
// 9. HỦY KẾT BẠN
// ========================================================

export function removeFriend(friendUserId) {
    return apiRequest(
        `/api/friends/${friendUserId}`,
        { method: "DELETE" }
    );
}

// Mời bạn bè vào phòng
export function createRoomInvitation(roomCode, inviteeUsername) {
    return apiRequest(
        `/api/rooms/${encodeURIComponent(roomCode)}/invitations`,
        {
            method: "POST",
            body: JSON.stringify({ inviteeUsername })
        }
    );
}