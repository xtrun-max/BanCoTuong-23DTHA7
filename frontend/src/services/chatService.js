
import { apiRequest } from "./apiClient";

// Lấy lịch sử tin nhắn hoặc các tin nhắn mới sau một ID.
export function getRoomMessages(roomCode, afterId = 0) {
    const query = afterId > 0 ? `?afterId=${afterId}` : "";

    return apiRequest(
        `/api/rooms/${encodeURIComponent(roomCode)}/messages${query}`
    );
}

// Gửi tin nhắn vào phòng.
export function sendRoomMessage(roomCode, messageText) {
    return apiRequest(
        `/api/rooms/${encodeURIComponent(roomCode)}/messages`,
        {
            method: "POST",
            body: JSON.stringify({ messageText })
        }
    );
}
