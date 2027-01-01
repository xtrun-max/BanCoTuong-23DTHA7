
const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL || "http://localhost:8081";

// Hàm gọi API thông báo có xác thực JWT.
async function notificationRequest(
    path,
    accessToken,
    options = {}
) {
    if (!accessToken) {
        throw new Error("Bạn chưa đăng nhập.");
    }

    const response = await fetch(
        `${API_BASE_URL}/api/notifications${path}`,
        {
            ...options,
            headers: {
                Authorization: `Bearer ${accessToken}`,
                ...(options.body
                    ? { "Content-Type": "application/json" }
                    : {}),
                ...options.headers
            }
        }
    );

    const responseText = await response.text();

    let data = null;

    if (responseText) {
        try {
            data = JSON.parse(responseText);
        } catch {
            data = responseText;
        }
    }

    if (!response.ok) {
        throw new Error(
            data?.message ||
            data?.error ||
            `Yêu cầu thất bại. HTTP ${response.status}`
        );
    }

    return data;
}

// Lấy 30 thông báo gần nhất.
export function getNotifications(accessToken) {
    return notificationRequest("", accessToken);
}

// Lấy số lượng thông báo chưa đọc.
export async function getUnreadNotificationCount(accessToken) {
    const data = await notificationRequest(
        "/unread-count",
        accessToken
    );

    return Number(data?.unreadCount ?? 0);
}

// Đánh dấu một thông báo đã đọc.
export function markNotificationAsRead(
    notificationId,
    accessToken
) {
    return notificationRequest(
        `/${notificationId}/read`,
        accessToken,
        {
            method: "PATCH"
        }
    );
}

// Đánh dấu tất cả thông báo đã đọc.
export function markAllNotificationsAsRead(accessToken) {
    return notificationRequest(
        "/read-all",
        accessToken,
        {
            method: "PATCH"
        }
    );
}
