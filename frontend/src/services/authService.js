
const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL || "http://localhost:8081";

const TOKEN_KEY = "kdt_access_token";

// Đọc và xử lý phản hồi từ Backend
async function readResponse(response, fallbackMessage) {
    const responseText = await response.text();

    let data = {};

    if (responseText) {
        try {
            data = JSON.parse(responseText);
        } catch {
            data = {};
        }
    }

    if (!response.ok) {
        if (response.status === 401) {
            throw new Error(
                "Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại."
            );
        }

        throw new Error(
            data.message ||
            fallbackMessage ||
            data.error ||
            "Yêu cầu không thành công."
        );
    }

    return data;
}

// Gọi API công khai: đăng ký, đăng nhập
async function sendAuthRequest(endpoint, payload, fallbackMessage) {
    let response;

    try {
        response = await fetch(
            `${API_BASE_URL}/api/auth/${endpoint}`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(payload)
            }
        );
    } catch {
        throw new Error(
            "Không thể kết nối Backend. Hãy kiểm tra Spring Boot."
        );
    }

    return readResponse(response, fallbackMessage);
}

// Gọi API cần JWT
async function sendProtectedRequest(path, options = {}) {
    const token = sessionStorage.getItem(TOKEN_KEY);

    if (!token) {
        throw new Error("Bạn chưa đăng nhập.");
    }

    let response;

    try {
        response = await fetch(`${API_BASE_URL}${path}`, {
            ...options,
            headers: {
                ...options.headers,
                Authorization: `Bearer ${token}`
            }
        });
    } catch {
        throw new Error(
            "Không thể kết nối Backend. Hãy kiểm tra Spring Boot."
        );
    }

    return readResponse(
        response,
        "Không thể xử lý yêu cầu."
    );
}

// Đăng ký (trả về yêu cầu xác thực OTP 6 số)
export function registerAccount(userData) {
    return sendAuthRequest(
        "register",
        userData,
        "Không thể đăng ký. Username hoặc email có thể đã tồn tại hoặc thông tin chưa hợp lệ."
    );
}

// Xác thực OTP đăng ký (BAN-6, BAN-8)
export function verifyRegisterOtp(email, otp) {
    return sendAuthRequest(
        "verify-register-otp",
        { email, otp },
        "Mã OTP không chính xác hoặc đã hết hạn."
    );
}

// Gửi lại OTP đăng ký (cooldown 60s)
export function resendRegisterOtp(email) {
    return sendAuthRequest(
        "resend-register-otp",
        { email },
        "Chưa thể gửi lại mã OTP."
    );
}

// Đăng nhập: trả về accessToken và user
export function loginAccount(loginData) {
    return sendAuthRequest(
        "login",
        loginData,
        "Tên đăng nhập/email hoặc mật khẩu không chính xác."
    );
}

// Quên mật khẩu - Bước 1: Gửi OTP
export function forgotPassword(email) {
    return sendAuthRequest(
        "forgot-password",
        { email },
        "Không thể gửi mã OTP đặt lại mật khẩu."
    );
}

// Quên mật khẩu - Bước 2: Xác thực OTP -> lấy resetToken
export function verifyForgotOtp(email, otp) {
    return sendAuthRequest(
        "verify-forgot-otp",
        { email, otp },
        "Mã OTP không chính xác hoặc đã hết hạn."
    );
}

// Quên mật khẩu - Bước 3: Đặt mật khẩu mới
export function resetPassword(email, resetToken, newPassword) {
    return sendAuthRequest(
        "reset-password",
        { email, resetToken, newPassword },
        "Không thể đặt lại mật khẩu."
    );
}

// Lấy thông tin người dùng hiện tại
export function getCurrentUser() {
    return sendProtectedRequest("/api/auth/me", {
        method: "GET"
    });
}
