
const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL || "http://localhost:8081";

export async function apiRequest(path, options = {}) {
    const token = sessionStorage.getItem("kdt_access_token");

    if (!token) {
        throw new Error("Bạn chưa đăng nhập hoặc phiên đăng nhập đã hết hạn.");
    }

    const headers = {
        Accept: "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        Authorization: `Bearer ${token}`,
        ...options.headers
    };

    const response = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        headers
    });

    const rawData = await response.text();
    let data = null;

    try {
        data = rawData ? JSON.parse(rawData) : null;
    } catch {
        data = rawData;
    }

    if (!response.ok) {
        throw new Error(
            data?.message ||
            data?.error ||
            `Yêu cầu thất bại (HTTP ${response.status}).`
        );
    }

    return data;
}
