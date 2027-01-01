
import { apiRequest } from "./apiClient";

// Cập nhật hồ sơ của tài khoản đang đăng nhập.
export function updateMyProfile(profileData) {
    return apiRequest("/api/users/me", {
        method: "PATCH",
        body: JSON.stringify({
            displayName: profileData.displayName,
            avatarUrl: profileData.avatarUrl
        })
    });
}
