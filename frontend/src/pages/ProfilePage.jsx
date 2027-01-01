
import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router";

import { useAuth } from "../contexts/AuthContext";
import { updateMyProfile } from "../services/profileService";

import "./ProfilePage.css";
import "./NewFeatures.css";

function formatDate(value) {
    if (!value) return "Chưa có thông tin";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Không xác định";
    }

    return date.toLocaleString("vi-VN");
}

function ProfilePage() {
    const {
        user,
        isLoggedIn,
        isCheckingAuth,
        updateUserProfile
    } = useAuth();

    const [displayName, setDisplayName] = useState(
        user?.displayName || ""
    );

    const [avatarUrl, setAvatarUrl] = useState(
        user?.avatarUrl || ""
    );

    const [avatarError, setAvatarError] = useState(false);
    const [saving, setSaving] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    // Đồng bộ form khi thông tin tài khoản được cập nhật.
    useEffect(() => {
        setDisplayName(user?.displayName || "");
        setAvatarUrl(user?.avatarUrl || "");
        setAvatarError(false);
    }, [user]);

    // Xóa thông báo khi người dùng thay đổi dữ liệu.
    const handleDisplayNameChange = event => {
        setDisplayName(event.target.value);
        setError("");
        setSuccess("");
    };

    const handleAvatarChange = event => {
        setAvatarUrl(event.target.value);
        setAvatarError(false);
        setError("");
        setSuccess("");
    };

    const handleSave = async event => {
        event.preventDefault();

        const normalizedName = displayName.trim();
        const normalizedAvatar = avatarUrl.trim();

        if (!normalizedName) {
            setError("Tên hiển thị không được để trống.");
            return;
        }

        if (normalizedName.length > 80) {
            setError("Tên hiển thị tối đa 80 ký tự.");
            return;
        }

        if (normalizedAvatar.length > 500) {
            setError("Đường dẫn avatar tối đa 500 ký tự.");
            return;
        }

        // Kiểm tra URL ngay trên Frontend.
        if (normalizedAvatar) {
            try {
                const url = new URL(normalizedAvatar);

                if (
                    url.protocol !== "https:" &&
                    url.protocol !== "http:"
                ) {
                    throw new Error("URL không hợp lệ");
                }
            } catch {
                setError(
                    "Đường dẫn avatar phải là URL HTTP hoặc HTTPS hợp lệ."
                );
                return;
            }
        }

        try {
            setSaving(true);
            setError("");
            setSuccess("");

            const updatedUser = await updateMyProfile({
                displayName: normalizedName,
                avatarUrl: normalizedAvatar
            });

            // Đồng bộ hồ sơ mới vào AuthContext.
            updateUserProfile(updatedUser);

            setSuccess(
                "Cập nhật hồ sơ cá nhân thành công."
            );

        } catch (err) {
            setError(
                err.message ||
                "Không thể cập nhật hồ sơ. Vui lòng thử lại."
            );
        } finally {
            setSaving(false);
        }
    };

    if (isCheckingAuth) {
        return (
            <main className="route-page profile-page">
                <div className="profile-loading">
                    Đang kiểm tra tài khoản...
                </div>
            </main>
        );
    }

    if (!isLoggedIn) {
        return <Navigate to="/login" replace />;
    }

    const currentDisplayName =
        user?.displayName || user?.username || "Người chơi";

    const avatarInitial =
        currentDisplayName.trim().charAt(0).toUpperCase() || "象";

    return (
        <main className="route-page profile-page">
            <section className="profile-page__heading">
                <span className="profile-page__eyebrow">
                    KỲ ĐẠO TRANH HÙNG
                </span>

                <h1>Hồ sơ cá nhân</h1>

                <p>
                    Quản lý thông tin và hình ảnh đại diện
                    của tài khoản của bạn.
                </p>
            </section>

            <section className="profile-card">

                <div className="profile-card__top">
                    <div className="profile-avatar">
                        {avatarUrl.trim() && !avatarError ? (
                            <img
                                src={avatarUrl.trim()}
                                alt="Ảnh đại diện"
                                onError={() => setAvatarError(true)}
                            />
                        ) : (
                            <span>{avatarInitial}</span>
                        )}
                    </div>

                    <div className="profile-card__identity">
                        <h2>{currentDisplayName}</h2>

                        <p>@{user?.username}</p>

                        <span className="profile-status">
                            <span />
                            Tài khoản hoạt động
                        </span>
                    </div>
                </div>

                <div className="profile-stats-grid">
                    <div className="profile-stat-box">
                        <strong>{user?.eloRating ?? 1200}</strong>
                        <span>Điểm ELO</span>
                    </div>
                    <div className="profile-stat-box">
                        <strong>{user?.gamesPlayed ?? 0}</strong>
                        <span>Tổng trận</span>
                    </div>
                    <div className="profile-stat-box">
                        <strong className="elo-delta-pos">{user?.wins ?? 0}</strong>
                        <span>Thắng</span>
                    </div>
                    <div className="profile-stat-box">
                        <strong>{user?.draws ?? 0}</strong>
                        <span>Hòa</span>
                    </div>
                    <div className="profile-stat-box">
                        <strong className="elo-delta-neg">{user?.losses ?? 0}</strong>
                        <span>Thua</span>
                    </div>
                </div>

                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
                    <Link to="/history" className="feature-btn">
                        Lịch sử trận đấu
                    </Link>
                    <Link to="/saved-games" className="feature-btn">
                        Ván cờ đã lưu
                    </Link>
                    <Link to="/leaderboard" className="feature-btn">
                        Bảng xếp hạng
                    </Link>
                </div>

                <div className="profile-card__divider" />

                <form
                    className="profile-form"
                    onSubmit={handleSave}
                >
                    <div className="profile-form__heading">
                        <h3>Thông tin cá nhân</h3>

                        <p>
                            Bạn có thể thay đổi tên hiển thị
                            và ảnh đại diện.
                        </p>
                    </div>

                    <div className="profile-field">
                        <label htmlFor="profile-username">
                            Tên đăng nhập
                        </label>

                        <input
                            id="profile-username"
                            type="text"
                            value={user?.username || ""}
                            disabled
                        />

                        <small>
                            Tên đăng nhập không thể thay đổi.
                        </small>
                    </div>

                    <div className="profile-field">
                        <label htmlFor="profile-email">
                            Email
                        </label>

                        <input
                            id="profile-email"
                            type="email"
                            value={user?.email || ""}
                            disabled
                        />

                        <small>
                            Email được bảo vệ và không thể
                            chỉnh sửa tại đây.
                        </small>
                    </div>

                    <div className="profile-field">
                        <label htmlFor="profile-display-name">
                            Tên hiển thị
                        </label>

                        <input
                            id="profile-display-name"
                            type="text"
                            value={displayName}
                            onChange={handleDisplayNameChange}
                            placeholder="Nhập tên hiển thị"
                            maxLength={80}
                            required
                        />

                        <small>
                            Tối đa 80 ký tự.
                        </small>
                    </div>

                    <div className="profile-field">
                        <label htmlFor="profile-avatar">
                            Đường dẫn ảnh đại diện
                        </label>

                        <input
                            id="profile-avatar"
                            type="url"
                            value={avatarUrl}
                            onChange={handleAvatarChange}
                            placeholder="https://example.com/avatar.png"
                            maxLength={500}
                        />

                        <small>
                            Nhập URL ảnh HTTP hoặc HTTPS.
                            Để trống nếu muốn xóa avatar.
                        </small>
                    </div>

                    {error && (
                        <div
                            className="profile-message profile-message--error"
                            role="alert"
                        >
                            {error}
                        </div>
                    )}

                    {success && (
                        <div
                            className="profile-message profile-message--success"
                            role="status"
                        >
                            {success}
                        </div>
                    )}

                    <div className="profile-form__actions">
                        <button
                            type="submit"
                            className="profile-save-button"
                            disabled={saving}
                        >
                            {saving
                                ? "Đang lưu..."
                                : "Lưu thay đổi"}
                        </button>
                    </div>
                </form>

                <div className="profile-card__divider" />

                <div className="profile-account-details">
                    <h3>Thông tin tài khoản</h3>

                    <div className="profile-detail-row">
                        <span>Vai trò</span>

                        <strong>
                            {user?.userRole || "USER"}
                        </strong>
                    </div>

                    <div className="profile-detail-row">
                        <span>Xác thực email</span>

                        <strong>
                            {user?.emailVerified
                                ? "Đã xác thực"
                                : "Chưa xác thực"}
                        </strong>
                    </div>

                    <div className="profile-detail-row">
                        <span>Ngày tạo tài khoản</span>

                        <strong>
                            {formatDate(user?.createdAt)}
                        </strong>
                    </div>

                    <div className="profile-detail-row">
                        <span>Đăng nhập gần nhất</span>

                        <strong>
                            {formatDate(user?.lastLoginAt)}
                        </strong>
                    </div>
                </div>
            </section>
        </main>
    );
}

export default ProfilePage;
