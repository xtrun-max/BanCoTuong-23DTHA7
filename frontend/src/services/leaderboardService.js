const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL || "http://localhost:8081";

export async function getLeaderboard(limit = 50) {
    const token = sessionStorage.getItem("kdt_access_token");
    const headers = {
        Accept: "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
    const response = await fetch(
        `${API_BASE_URL}/api/leaderboard?limit=${encodeURIComponent(limit)}`,
        { headers }
    );
    const data = await response.json().catch(() => null);
    if (!response.ok) {
        throw new Error(data?.message || "Không thể tải bảng xếp hạng.");
    }
    return data;
}
