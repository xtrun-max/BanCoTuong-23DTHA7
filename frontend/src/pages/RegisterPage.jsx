import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
    registerAccount,
    verifyRegisterOtp,
    resendRegisterOtp
} from "../services/authService";

function formatSeconds(sec) {
    const m = Math.floor(Math.max(0, sec) / 60);
    const s = Math.max(0, sec) % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function RegisterPage() {
    const navigate = useNavigate();

    const [step, setStep] = useState("form"); // "form" | "otp"
    const [username, setUsername] = useState("");
    const [displayName, setDisplayName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);

    // Trạng thái xác thực OTP (BAN-4, BAN-6, BAN-8)
    const [registeredEmail, setRegisteredEmail] = useState("");
    const [otpCode, setOtpCode] = useState("");
    const [devOtp, setDevOtp] = useState("");
    const [otpExpiresIn, setOtpExpiresIn] = useState(300);
    const [resendCooldown, setResendCooldown] = useState(0);

    const [message, setMessage] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        if (step !== "otp") {
            return undefined;
        }
        const timer = setInterval(() => {
            setOtpExpiresIn((prev) => (prev > 0 ? prev - 1 : 0));
            setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
        }, 1000);
        return () => clearInterval(timer);
    }, [step]);

    const handleSubmit = async (event) => {
        event.preventDefault();
        setMessage("");

        const cleanUsername = username.trim();
        const cleanDisplayName = displayName.trim();
        const cleanEmail = email.trim().toLowerCase();

        if (cleanUsername.length < 3 || !/^[a-zA-Z0-9_]+$/.test(cleanUsername)) {
            setMessage("Tên đăng nhập từ 3–50 ký tự, chỉ gồm chữ, số và dấu gạch dưới (_).");
            return;
        }

        if (!cleanDisplayName) {
            setMessage("Vui lòng nhập tên hiển thị.");
            return;
        }

        if (!cleanEmail) {
            setMessage("Vui lòng nhập địa chỉ email.");
            return;
        }

        if (
            password.length < 8 ||
            password.length > 64 ||
            !/[A-Z]/.test(password) ||
            !/[a-z]/.test(password) ||
            !/\d/.test(password)
        ) {
            setMessage("Mật khẩu 8–64 ký tự, gồm ít nhất 1 chữ hoa, 1 chữ thường và 1 chữ số.");
            return;
        }

        if (new TextEncoder().encode(password).length > 72) {
            setMessage("Mật khẩu vượt quá giới hạn 72 byte của BCrypt.");
            return;
        }

        try {
            setIsSubmitting(true);

            const res = await registerAccount({
                username: cleanUsername,
                email: cleanEmail,
                password,
                displayName: cleanDisplayName
            });

            if (res?.requiresOtp) {
                setRegisteredEmail(res.email || cleanEmail);
                setDevOtp(res.devOtp || "");
                setOtpExpiresIn(res.otpExpiresInSeconds || 300);
                setResendCooldown(res.resendCooldownSeconds || 60);
                setOtpCode("");
                setMessage(res.message || "Vui lòng nhập mã OTP 6 số để kích hoạt tài khoản.");
                setStep("otp");
            } else {
                navigate("/login", {
                    replace: true,
                    state: { message: "Đăng ký thành công! Vui lòng đăng nhập." }
                });
            }
        } catch (error) {
            setMessage(error.message || "Đăng ký thất bại.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleVerifyOtp = async (event) => {
        event.preventDefault();
        setMessage("");

        const cleanOtp = otpCode.trim();
        if (!/^\d{6}$/.test(cleanOtp)) {
            setMessage("Mã OTP phải gồm đúng 6 chữ số.");
            return;
        }

        try {
            setIsSubmitting(true);
            await verifyRegisterOtp(registeredEmail, cleanOtp);
            navigate("/login", {
                replace: true,
                state: {
                    message: "Xác thực OTP thành công! Tài khoản đã kích hoạt, mời bạn đăng nhập."
                }
            });
        } catch (error) {
            setMessage(error.message || "Xác thực OTP thất bại.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleResendOtp = async () => {
        if (resendCooldown > 0 || isSubmitting) {
            return;
        }
        setMessage("");
        try {
            setIsSubmitting(true);
            const res = await resendRegisterOtp(registeredEmail);
            setDevOtp(res.devOtp || "");
            setOtpExpiresIn(res.otpExpiresInSeconds || 300);
            setResendCooldown(res.resendCooldownSeconds || 60);
            setMessage(res.message || "Đã gửi lại mã OTP mới.");
        } catch (error) {
            setMessage(error.message || "Không thể gửi lại mã OTP.");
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

                {step === "form" ? (
                    <>
                        <h1>Tạo tài khoản</h1>

                        <p className="auth-description">
                            Tham gia cộng đồng những người yêu thích cờ tướng.
                        </p>

                        <form onSubmit={handleSubmit}>
                            <div className="form-group">
                                <label htmlFor="register-username">
                                    Tên đăng nhập
                                </label>
                                <input
                                    id="register-username"
                                    type="text"
                                    placeholder="Nhập tên đăng nhập (chữ, số, _)"
                                    value={username}
                                    onChange={(event) => {
                                        setUsername(event.target.value);
                                        setMessage("");
                                    }}
                                    autoComplete="username"
                                    minLength={3}
                                    maxLength={50}
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="register-display-name">
                                    Tên hiển thị
                                </label>
                                <input
                                    id="register-display-name"
                                    type="text"
                                    placeholder="Nhập tên hiển thị"
                                    value={displayName}
                                    onChange={(event) => {
                                        setDisplayName(event.target.value);
                                        setMessage("");
                                    }}
                                    maxLength={80}
                                    autoComplete="name"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="register-email">
                                    Email
                                </label>
                                <input
                                    id="register-email"
                                    type="email"
                                    placeholder="Nhập địa chỉ email"
                                    value={email}
                                    onChange={(event) => {
                                        setEmail(event.target.value);
                                        setMessage("");
                                    }}
                                    autoComplete="email"
                                    maxLength={254}
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="register-password">
                                    Mật khẩu
                                </label>
                                <div className="auth-password-field">
                                    <input
                                        id="register-password"
                                        type={showPassword ? "text" : "password"}
                                        placeholder="Tạo mật khẩu mạnh"
                                        value={password}
                                        onChange={(event) => {
                                            setPassword(event.target.value);
                                            setMessage("");
                                        }}
                                        autoComplete="new-password"
                                        minLength={8}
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
                                <small className="auth-field-hint">
                                    8–64 ký tự, gồm ít nhất 1 chữ hoa, 1 chữ thường và 1 chữ số.
                                </small>
                            </div>

                            <button
                                type="submit"
                                className="btn btn-primary auth-submit"
                                disabled={isSubmitting}
                            >
                                {isSubmitting ? "Đang đăng ký..." : "Đăng ký & nhận mã OTP"}
                            </button>
                        </form>
                    </>
                ) : (
                    <>
                        <h1>Xác thực OTP</h1>
                        <p className="auth-description">
                            Nhập mã OTP 6 chữ số đã gửi tới <strong>{registeredEmail}</strong>.
                            Hiệu lực còn lại: <strong>{formatSeconds(otpExpiresIn)}</strong>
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

                        <form onSubmit={handleVerifyOtp}>
                            <div className="form-group">
                                <label htmlFor="register-otp">Mã OTP (6 chữ số)</label>
                                <input
                                    id="register-otp"
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={6}
                                    placeholder="Nhập 6 chữ số OTP"
                                    value={otpCode}
                                    onChange={(e) => {
                                        setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6));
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
                                {isSubmitting ? "Đang xác thực..." : "Xác nhận OTP"}
                            </button>

                            <button
                                type="button"
                                className="btn btn-secondary auth-submit"
                                style={{ marginTop: "10px" }}
                                onClick={handleResendOtp}
                                disabled={resendCooldown > 0 || isSubmitting}
                            >
                                {resendCooldown > 0
                                    ? `Gửi lại mã sau ${resendCooldown}s`
                                    : "Gửi lại mã OTP"}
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
                    Đã có tài khoản?{" "}
                    <Link to="/login">
                        Đăng nhập
                    </Link>
                </p>
            </div>
        </main>
    );
}

export default RegisterPage;
