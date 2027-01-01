import { useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router";

import {
    loginAccount,
    forgotPassword,
    verifyForgotOtp,
    resetPassword
} from "../services/authService";
import { useAuth } from "../contexts/AuthContext";

function formatSeconds(sec) {
    const m = Math.floor(Math.max(0, sec) / 60);
    const s = Math.max(0, sec) % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function LoginPage() {
    const navigate = useNavigate();
    const location = useLocation();
    const { login } = useAuth();

    // mode: "login" | "forgot-email" | "forgot-otp" | "forgot-reset"
    const [mode, setMode] = useState("login");

    // Login state
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);

    // Forgot password 3-step state (BAN-5, BAN-12, BAN-13)
    const [forgotEmail, setForgotEmail] = useState("");
    const [forgotOtp, setForgotOtp] = useState("");
    const [devOtp, setDevOtp] = useState("");
    const [resetToken, setResetToken] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [otpExpiresIn, setOtpExpiresIn] = useState(300);
    const [resendCooldown, setResendCooldown] = useState(0);

    const [message, setMessage] = useState(
        location.state?.message || ""
    );
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        if (mode !== "forgot-otp") {
            return undefined;
        }
        const timer = setInterval(() => {
            setOtpExpiresIn((prev) => (prev > 0 ? prev - 1 : 0));
            setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
        }, 1000);
        return () => clearInterval(timer);
    }, [mode]);

    const handleSubmit = async (event) => {
        event.preventDefault();
        setMessage("");

        const cleanUsername = username.trim();
        if (!cleanUsername) {
            setMessage("Vui lòng nhập tên đăng nhập hoặc email.");
            return;
        }
        if (!password) {
            setMessage("Vui lòng nhập mật khẩu.");
            return;
        }

        try {
            setIsSubmitting(true);
            const result = await loginAccount({
                usernameOrEmail: cleanUsername,
                password
            });

            if (!result?.user || !result?.accessToken) {
                throw new Error("Backend không trả về thông tin đăng nhập hợp lệ.");
            }

            login(result.user, result.accessToken);
            navigate("/", { replace: true });
        } catch (error) {
            setMessage(error.message || "Đăng nhập thất bại. Vui lòng thử lại.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSendForgotOtp = async (event) => {
        event?.preventDefault();
        setMessage("");
        const cleanEmail = forgotEmail.trim().toLowerCase();
        if (!cleanEmail) {
            setMessage("Vui lòng nhập email đã đăng ký.");
            return;
        }
        try {
            setIsSubmitting(true);
            const res = await forgotPassword(cleanEmail);
            setForgotEmail(res.email || cleanEmail);
            setDevOtp(res.devOtp || "");
            setOtpExpiresIn(res.otpExpiresInSeconds || 300);
            setResendCooldown(res.resendCooldownSeconds || 60);
            setForgotOtp("");
            setMessage(res.message || "Đã gửi mã OTP đặt lại mật khẩu.");
            setMode("forgot-otp");
        } catch (error) {
            setMessage(error.message || "Không thể gửi mã OTP.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleVerifyForgotOtp = async (event) => {
        event.preventDefault();
        setMessage("");
        if (!/^\d{6}$/.test(forgotOtp.trim())) {
            setMessage("Mã OTP phải gồm đúng 6 chữ số.");
            return;
        }
        try {
            setIsSubmitting(true);
            const res = await verifyForgotOtp(forgotEmail, forgotOtp.trim());
            setResetToken(res.resetToken);
            setNewPassword("");
            setConfirmPassword("");
            setMessage(res.message || "Xác thực OTP thành công. Hãy nhập mật khẩu mới.");
            setMode("forgot-reset");
        } catch (error) {
            setMessage(error.message || "Mã OTP không đúng hoặc đã hết hạn.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleResetPassword = async (event) => {
        event.preventDefault();
        setMessage("");
        if (
            newPassword.length < 8 ||
            newPassword.length > 64 ||
            !/[A-Z]/.test(newPassword) ||
            !/[a-z]/.test(newPassword) ||
            !/\d/.test(newPassword)
        ) {
            setMessage("Mật khẩu mới 8–64 ký tự, gồm ít nhất 1 chữ hoa, 1 chữ thường và 1 chữ số.");
            return;
        }
        if (newPassword !== confirmPassword) {
            setMessage("Mật khẩu xác nhận không khớp.");
            return;
        }
        try {
            setIsSubmitting(true);
            const res = await resetPassword(forgotEmail, resetToken, newPassword);
            setMode("login");
            setPassword("");
            setMessage(res.message || "Đặt lại mật khẩu thành công! Mời bạn đăng nhập.");
        } catch (error) {
            setMessage(error.message || "Không thể đặt lại mật khẩu.");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <main className="route-page auth-page">
            <div className="auth-card">
                <Link to="/" className="auth-back">
                    ← Trở về trang chủ
                </Link>

                <div className="auth-logo">象</div>

                <span className="section-label">
                    KỲ ĐẠO TRANH HÙNG
                </span>

                {mode === "login" && (
                    <>
                        <h1>Đăng nhập</h1>
                        <p className="auth-description">
                            Đăng nhập để tham gia những trận đấu cờ tướng.
                        </p>

                        <form onSubmit={handleSubmit}>
                            <div className="form-group">
                                <label htmlFor="login-username">
                                    Tên đăng nhập hoặc email
                                </label>
                                <input
                                    id="login-username"
                                    type="text"
                                    placeholder="Nhập tên đăng nhập hoặc email"
                                    value={username}
                                    onChange={(event) => {
                                        setUsername(event.target.value);
                                        setMessage("");
                                    }}
                                    autoComplete="username"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="login-password">
                                    Mật khẩu
                                </label>
                                <div className="auth-password-field">
                                    <input
                                        id="login-password"
                                        type={showPassword ? "text" : "password"}
                                        placeholder="Nhập mật khẩu"
                                        value={password}
                                        onChange={(event) => {
                                            setPassword(event.target.value);
                                            setMessage("");
                                        }}
                                        autoComplete="current-password"
                                        required
                                    />
                                    <button
                                        type="button"
                                        className="auth-password-toggle"
                                        onClick={() => setShowPassword((c) => !c)}
                                        aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                                    >
                                        {showPassword ? "Ẩn" : "Hiện"}
                                    </button>
                                </div>
                            </div>

                            <div style={{ textAlign: "right", marginBottom: "14px" }}>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setMode("forgot-email");
                                        setMessage("");
                                    }}
                                    style={{
                                        background: "none",
                                        border: "none",
                                        color: "#d4af37",
                                        cursor: "pointer",
                                        fontSize: "0.9rem",
                                        textDecoration: "underline"
                                    }}
                                >
                                    Quên mật khẩu?
                                </button>
                            </div>

                            <button
                                type="submit"
                                className="btn btn-primary auth-submit"
                                disabled={isSubmitting}
                            >
                                {isSubmitting ? "Đang đăng nhập..." : "Đăng nhập"}
                            </button>
                        </form>
                    </>
                )}

                {mode === "forgot-email" && (
                    <>
                        <h1>Quên mật khẩu</h1>
                        <p className="auth-description">
                            Bước 1/3: Nhập email tài khoản để nhận mã OTP 6 chữ số.
                        </p>
                        <form onSubmit={handleSendForgotOtp}>
                            <div className="form-group">
                                <label htmlFor="forgot-email">Email tài khoản</label>
                                <input
                                    id="forgot-email"
                                    type="email"
                                    placeholder="Nhập địa chỉ email"
                                    value={forgotEmail}
                                    onChange={(e) => {
                                        setForgotEmail(e.target.value);
                                        setMessage("");
                                    }}
                                    required
                                />
                            </div>
                            <button
                                type="submit"
                                className="btn btn-primary auth-submit"
                                disabled={isSubmitting}
                            >
                                {isSubmitting ? "Đang gửi OTP..." : "Gửi mã OTP"}
                            </button>
                            <button
                                type="button"
                                className="btn btn-secondary auth-submit"
                                style={{ marginTop: "10px" }}
                                onClick={() => {
                                    setMode("login");
                                    setMessage("");
                                }}
                            >
                                Quay lại đăng nhập
                            </button>
                        </form>
                    </>
                )}

                {mode === "forgot-otp" && (
                    <>
                        <h1>Xác thực OTP</h1>
                        <p className="auth-description">
                            Bước 2/3: Nhập mã OTP gửi tới <strong>{forgotEmail}</strong>.
                            Còn lại: <strong>{formatSeconds(otpExpiresIn)}</strong>
                        </p>
                        {devOtp && (
                            <div
                                style={{
                                    padding: "10px 14px",
                                    borderRadius: "10px",
                                    background: "rgba(212, 175, 55, 0.14)",
                                    border: "1px solid rgba(212, 175, 55, 0.45)",
                                    marginBottom: "14px",
                                    fontSize: "0.92rem"
                                }}
                            >
                                Mã OTP thử nghiệm (Local): <strong style={{ letterSpacing: "3px" }}>{devOtp}</strong>
                            </div>
                        )}
                        <form onSubmit={handleVerifyForgotOtp}>
                            <div className="form-group">
                                <label htmlFor="forgot-otp">Mã OTP (6 chữ số)</label>
                                <input
                                    id="forgot-otp"
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={6}
                                    placeholder="Nhập 6 chữ số OTP"
                                    value={forgotOtp}
                                    onChange={(e) => {
                                        setForgotOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
                                        setMessage("");
                                    }}
                                    required
                                />
                            </div>
                            <button
                                type="submit"
                                className="btn btn-primary auth-submit"
                                disabled={isSubmitting || otpExpiresIn === 0}
                            >
                                {isSubmitting ? "Đang xác thực..." : "Tiếp tục"}
                            </button>
                            <button
                                type="button"
                                className="btn btn-secondary auth-submit"
                                style={{ marginTop: "10px" }}
                                onClick={handleSendForgotOtp}
                                disabled={resendCooldown > 0 || isSubmitting}
                            >
                                {resendCooldown > 0 ? `Gửi lại sau ${resendCooldown}s` : "Gửi lại mã OTP"}
                            </button>
                        </form>
                    </>
                )}

                {mode === "forgot-reset" && (
                    <>
                        <h1>Đặt mật khẩu mới</h1>
                        <p className="auth-description">
                            Bước 3/3: Tạo mật khẩu mới khác với mật khẩu cũ.
                        </p>
                        <form onSubmit={handleResetPassword}>
                            <div className="form-group">
                                <label htmlFor="reset-new-password">Mật khẩu mới</label>
                                <input
                                    id="reset-new-password"
                                    type="password"
                                    placeholder="8–64 ký tự, có chữ hoa, thường, số"
                                    value={newPassword}
                                    onChange={(e) => {
                                        setNewPassword(e.target.value);
                                        setMessage("");
                                    }}
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label htmlFor="reset-confirm-password">Xác nhận mật khẩu mới</label>
                                <input
                                    id="reset-confirm-password"
                                    type="password"
                                    placeholder="Nhập lại mật khẩu mới"
                                    value={confirmPassword}
                                    onChange={(e) => {
                                        setConfirmPassword(e.target.value);
                                        setMessage("");
                                    }}
                                    required
                                />
                            </div>
                            <button
                                type="submit"
                                className="btn btn-primary auth-submit"
                                disabled={isSubmitting}
                            >
                                {isSubmitting ? "Đang cập nhật..." : "Lưu mật khẩu mới"}
                            </button>
                        </form>
                    </>
                )}

                {message && (
                    <p
                        className="auth-message"
                        role="status"
                        aria-live="polite"
                    >
                        {message}
                    </p>
                )}

                <p className="auth-footer">
                    Chưa có tài khoản?{" "}
                    <Link to="/register">
                        Đăng ký ngay
                    </Link>
                </p>
            </div>
        </main>
    );
}

export default LoginPage;
