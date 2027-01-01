
import { useEffect, useRef, useState } from "react";

import {
    Link,
    NavLink,
    useNavigate
} from "react-router";

import { useAuth } from "../../contexts/AuthContext";

import { useNotifications } from "../../hooks/useNotifications";

import "./AppHeaderProfile.css";

// ============================================================
// ĐỊNH DẠNG THỜI GIAN THÔNG BÁO
// ============================================================

function formatNotificationTime(value) {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "";
    }

    const elapsedSeconds = Math.max(
        0,
        Math.floor((Date.now() - date.getTime()) / 1000)
    );

    if (elapsedSeconds < 60) {
        return "Vừa xong";
    }

    const elapsedMinutes = Math.floor(elapsedSeconds / 60);

    if (elapsedMinutes < 60) {
        return `${elapsedMinutes} phút trước`;
    }

    const elapsedHours = Math.floor(elapsedMinutes / 60);

    if (elapsedHours < 24) {
        return `${elapsedHours} giờ trước`;
    }

    const displayName =
    user?.displayName?.trim() || user?.username || "Tài khoản";

    return new Intl.DateTimeFormat("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    }).format(date);
}

function getNotificationSymbol(type) {
    switch (type) {
        case "FRIEND_REQUEST_RECEIVED":
            return "♟";

        case "FRIEND_REQUEST_ACCEPTED":
            return "✓";

        case "FRIEND_REQUEST_DECLINED":
            return "×";

        case "ROOM_INVITATION_RECEIVED":
            return "⚔";

        default:
            return "♧";
    }
}

// ============================================================
// COMPONENT HEADER
// ============================================================

function AppHeader() {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [avatarFailed, setAvatarFailed] = useState(false);

    const [isNotificationOpen, setIsNotificationOpen] =
        useState(false);

    const [notificationActionError, setNotificationActionError] =
        useState("");

    const navigate = useNavigate();

    const headerRef = useRef(null);

    const { user, isLoggedIn, logout } = useAuth();

    const {
        notifications,
        unreadCount,
        loading: notificationsLoading,
        error: notificationError,
        connectionStatus,
        refreshNotifications,
        markAsRead,
        markAllAsRead
    } = useNotifications();

    // ========================================================
    // 1. THEO DÕI AVATAR
    // ========================================================

    useEffect(() => {
        setAvatarFailed(false);
    }, [user?.avatarUrl]);

    // ========================================================
    // 2. ĐÓNG POPUP KHI CLICK BÊN NGOÀI
    // ========================================================

    useEffect(() => {
        if (!isNotificationOpen) {
            return undefined;
        }

        const handleOutsideClick = event => {
            if (
                headerRef.current &&
                !headerRef.current.contains(event.target)
            ) {
                setIsNotificationOpen(false);
            }
        };

        const handleEscape = event => {
            if (event.key === "Escape") {
                setIsNotificationOpen(false);
            }
        };

        document.addEventListener(
            "mousedown",
            handleOutsideClick
        );

        document.addEventListener(
            "keydown",
            handleEscape
        );

        return () => {
            document.removeEventListener(
                "mousedown",
                handleOutsideClick
            );

            document.removeEventListener(
                "keydown",
                handleEscape
            );
        };
    }, [isNotificationOpen]);

    // ========================================================
    // 3. ĐÓNG MENU
    // ========================================================

    const closeMenu = () => {
        setIsMenuOpen(false);
    };

    // ========================================================
    // 4. ĐĂNG XUẤT
    // ========================================================

    const handleLogout = () => {
        logout();

        closeMenu();

        setIsNotificationOpen(false);

        navigate("/", {
            replace: true
        });
    };

    // ========================================================
    // 5. THÔNG TIN TÀI KHOẢN
    // ========================================================

    const displayName =
        user?.displayName ||
        user?.username ||
        "Người chơi";

    const avatarInitial =
        displayName.trim().charAt(0).toUpperCase() || "象";

    const renderAvatar = className => {
        if (user?.avatarUrl && !avatarFailed) {
            return (
                <img
                    src={user.avatarUrl}
                    alt="Avatar"
                    className={className}
                    onError={() => setAvatarFailed(true)}
                />
            );
        }

        return (
            <span
                className={`${className} header-avatar-fallback`}
            >
                {avatarInitial}
            </span>
        );
    };

    // ========================================================
    // 6. ĐÁNH DẤU MỘT THÔNG BÁO VÀ MỞ TRANG LIÊN QUAN
    // ========================================================

    const handleNotificationClick = async notification => {
        if (!notification) return;

        setNotificationActionError("");

        try {
            if (!notification.read) {
                await markAsRead(notification.id);
            }
        } catch (err) {
            setNotificationActionError(
                err.message ||
                "Không thể cập nhật trạng thái thông báo."
            );
        }

        setIsNotificationOpen(false);
        closeMenu();

        // Chỉ điều hướng đến đường dẫn nội bộ.
        const targetUrl =
            typeof notification.targetUrl === "string" &&
            notification.targetUrl.startsWith("/")
                ? notification.targetUrl
                : "/friends";

        navigate(targetUrl);
    };

    // ========================================================
    // 7. ĐÁNH DẤU TẤT CẢ THÔNG BÁO ĐÃ ĐỌC
    // ========================================================

    const handleMarkAllAsRead = async () => {
        if (unreadCount === 0) return;

        try {
            setNotificationActionError("");

            await markAllAsRead();

        } catch (err) {
            setNotificationActionError(
                err.message ||
                "Không thể đánh dấu tất cả thông báo."
            );
        }
    };

    // ========================================================
    // 8. TẢI LẠI DANH SÁCH THÔNG BÁO
    // ========================================================

    const handleRefreshNotifications = async () => {
        try {
            setNotificationActionError("");

            await refreshNotifications();

        } catch (err) {
            setNotificationActionError(
                err.message ||
                "Không thể tải lại thông báo."
            );
        }
    };

    // ========================================================
    // 9. COMPONENT CHUÔNG VÀ DANH SÁCH THÔNG BÁO
    // ========================================================

    const renderNotificationCenter = variant => {
        const isMobile = variant === "mobile";

        return (
            <div
                className={`header-notification-wrap ${
                    isMobile
                        ? "header-notification-wrap--mobile"
                        : "header-notification-wrap--desktop"
                }`}
            >
                <button
                    type="button"
                    className="header-notification-button"
                    onClick={() => {
                        setIsNotificationOpen(previous => !previous);
                        setNotificationActionError("");
                    }}
                    aria-label={
                        unreadCount > 0
                            ? `Bạn có ${unreadCount} thông báo chưa đọc`
                            : "Thông báo"
                    }
                    aria-expanded={isNotificationOpen}
                    aria-haspopup="dialog"
                    title="Thông báo"
                >
                    <svg
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                        className="header-notification-icon"
                    >
                        <path
                            d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.7"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                        <path
                            d="M10 21h4"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.7"
                            strokeLinecap="round"
                        />
                    </svg>

                    {unreadCount > 0 && (
                        <span className="header-notification-badge">
                            {unreadCount > 99
                                ? "99+"
                                : unreadCount}
                        </span>
                    )}
                </button>

                {isNotificationOpen && (
                    <section
                        className="notification-popover"
                        role="dialog"
                        aria-label="Trung tâm thông báo"
                    >
                        {/* HEADER POPUP */}
                        <div className="notification-popover-header">
                            <div>
                                <span className="notification-eyebrow">
                                    KỲ ĐẠO TRANH HÙNG
                                </span>

                                <h3>Thông báo</h3>

                                <p>
                                    {unreadCount > 0
                                        ? `${unreadCount} thông báo chưa đọc`
                                        : "Bạn đã xem hết thông báo"}
                                </p>
                            </div>

                            <button
                                type="button"
                                className="notification-close-button"
                                onClick={() => setIsNotificationOpen(false)}
                                aria-label="Đóng thông báo"
                            >
                                ×
                            </button>
                        </div>

                        {/* CÔNG CỤ */}
                        <div className="notification-toolbar">
                            <span
                                className={`notification-connection ${
                                    connectionStatus === "connected"
                                        ? "is-connected"
                                        : "is-disconnected"
                                }`}
                            >
                                <span className="notification-connection-dot" />

                                {connectionStatus === "connected"
                                    ? "Cập nhật trực tiếp"
                                    : connectionStatus === "connecting"
                                        ? "Đang kết nối..."
                                        : "Đang kết nối lại"}
                            </span>

                            <div className="notification-toolbar-actions">
                                <button
                                    type="button"
                                    onClick={handleRefreshNotifications}
                                    title="Tải lại thông báo"
                                    aria-label="Tải lại thông báo"
                                >
                                    ↻
                                </button>

                                <button
                                    type="button"
                                    onClick={handleMarkAllAsRead}
                                    disabled={unreadCount === 0}
                                >
                                    Đọc tất cả
                                </button>
                            </div>
                        </div>

                        {/* LỖI */}
                        {(notificationActionError || notificationError) && (
                            <div
                                className="notification-error"
                                role="alert"
                            >
                                {notificationActionError || notificationError}
                            </div>
                        )}

                        {/* DANH SÁCH */}
                        <div className="notification-list">
                            {notificationsLoading &&
                                notifications.length === 0 && (
                                    <div className="notification-state">
                                        <span className="notification-spinner" />
                                        <p>Đang tải thông báo...</p>
                                    </div>
                                )}

                            {!notificationsLoading &&
                                notifications.length === 0 && (
                                    <div className="notification-state">
                                        <span className="notification-empty-icon">
                                            ♧
                                        </span>

                                        <strong>Chưa có thông báo</strong>

                                        <p>
                                            Các lời mời kết bạn và lời mời
                                            tham gia phòng sẽ xuất hiện ở đây.
                                        </p>
                                    </div>
                                )}

                            {notifications.map(notification => (
                                <button
                                    type="button"
                                    key={notification.id}
                                    className={`notification-item ${
                                        notification.read
                                            ? "is-read"
                                            : "is-unread"
                                    }`}
                                    onClick={() =>
                                        handleNotificationClick(notification)
                                    }
                                >
                                    <span className="notification-item-icon">
                                        {getNotificationSymbol(
                                            notification.type
                                        )}
                                    </span>

                                    <span className="notification-item-content">
                                        <strong>
                                            {notification.title}
                                        </strong>

                                        <span className="notification-item-message">
                                            {notification.message}
                                        </span>

                                        <time>
                                            {formatNotificationTime(
                                                notification.createdAt
                                            )}
                                        </time>
                                    </span>

                                    {!notification.read && (
                                        <span
                                            className="notification-unread-dot"
                                            aria-label="Chưa đọc"
                                        />
                                    )}
                                </button>
                            ))}
                        </div>

                        {/* FOOTER */}
                        <div className="notification-popover-footer">
                            <button
                                type="button"
                                onClick={() => {
                                    setIsNotificationOpen(false);
                                    closeMenu();
                                    navigate("/friends");
                                }}
                            >
                                Xem lời mời và bạn bè
                                <span aria-hidden="true">→</span>
                            </button>
                        </div>
                    </section>
                )}
            </div>
        );
    };

    // ========================================================
    // 10. GIAO DIỆN HEADER
    // ========================================================

    return (
        <header className="topbar" ref={headerRef}>

            {/* LOGO */}
            <Link
                to="/"
                className="brand"
                aria-label="Kỳ Đạo Tranh Hùng - Trang chủ"
                onClick={closeMenu}
            >
                <div className="brand-logo">象</div>

                <div className="brand-text">
                    <strong>KỲ ĐẠO TRANH HÙNG</strong>
                    <span>
                        NƠI XƯNG BÁ CỦA CÁC KỲ THỦ VÕ LÂM
                    </span>
                </div>
            </Link>

            {/* MENU DESKTOP */}
            <nav
                className="navigation"
                aria-label="Điều hướng chính"
            >
                <NavLink to="/" end>
                    Trang chủ
                </NavLink>

                <Link to="/#features">
                    Tính năng
                </Link>

                <NavLink to="/rooms">
                    Phòng chơi
                </NavLink>

                <NavLink to="/leaderboard">
                    Xếp hạng
                </NavLink>

                {isLoggedIn && (
                    <>
                        <NavLink to="/history">
                            Lịch sử
                        </NavLink>

                        <NavLink to="/saved-games">
                            Ván đã lưu
                        </NavLink>

                        <NavLink to="/friends">
                            Bạn bè
                        </NavLink>
                    </>
                )}

                <Link to="/#about">
                    Giới thiệu
                </Link>
            </nav>

            {/* KHU VỰC TÀI KHOẢN DESKTOP */}
            <div className="header-account">
                {isLoggedIn ? (
                    <>
                        <span className="header-elo-chip" title="Điểm xếp hạng ELO">
                            ★ ELO {user?.eloRating ?? 1200}
                        </span>

                        <span
                            className="header-account-name"
                            title={user?.username}
                        >
                            {displayName}
                        </span>

                        <NavLink
                            to="/profile"
                            className="header-profile-link"
                            title="Hồ sơ cá nhân"
                        >
                            {renderAvatar("header-profile-avatar")}
                            <span>Hồ sơ</span>
                        </NavLink>

                        {renderNotificationCenter("desktop")}

                        <button
                            type="button"
                            className="header-link header-logout"
                            onClick={handleLogout}
                        >
                            Đăng xuất
                        </button>
                    </>
                ) : (
                    <Link to="/login" className="header-link">
                        Đăng nhập
                        <span aria-hidden="true">↗</span>
                    </Link>
                )}
            </div>

            {/* NÚT MENU MOBILE */}
            <button
                type="button"
                className="mobile-menu-button"
                onClick={() => {
                    setIsMenuOpen(previous => !previous);
                    setIsNotificationOpen(false);
                }}
                aria-label={isMenuOpen ? "Đóng menu" : "Mở menu"}
                aria-expanded={isMenuOpen}
                aria-controls="mobile-navigation"
            >
                {isMenuOpen ? "✕" : "☰"}
            </button>

            {/* MENU MOBILE */}
            {isMenuOpen && (
                <nav
                    id="mobile-navigation"
                    className="mobile-navigation"
                    aria-label="Điều hướng trên điện thoại"
                >
                    <NavLink
                        to="/"
                        end
                        onClick={closeMenu}
                    >
                        Trang chủ
                    </NavLink>

                    <Link
                        to="/#features"
                        onClick={closeMenu}
                    >
                        Tính năng
                    </Link>

                    <NavLink
                        to="/rooms"
                        onClick={closeMenu}
                    >
                        Phòng chơi
                    </NavLink>

                    <NavLink
                        to="/leaderboard"
                        onClick={closeMenu}
                    >
                        Xếp hạng
                    </NavLink>

                    {isLoggedIn && (
                        <>
                            <NavLink
                                to="/history"
                                onClick={closeMenu}
                            >
                                Lịch sử
                            </NavLink>

                            <NavLink
                                to="/saved-games"
                                onClick={closeMenu}
                            >
                                Ván đã lưu
                            </NavLink>
                        </>
                    )}

                    <Link
                        to="/#about"
                        onClick={closeMenu}
                    >
                        Giới thiệu
                    </Link>

                    {isLoggedIn ? (
                        <>
                            <div className="mobile-profile-summary">
                                {renderAvatar("mobile-profile-avatar")}

                                <span>
                                    Xin chào, {displayName}
                                </span>
                            </div>

                            {renderNotificationCenter("mobile")}

                            <NavLink
                                to="/friends"
                                onClick={closeMenu}
                            >
                                Bạn bè
                            </NavLink>

                            <NavLink
                                to="/profile"
                                onClick={closeMenu}
                            >
                                Hồ sơ cá nhân
                            </NavLink>

                            <button
                                type="button"
                                className="mobile-auth-button"
                                onClick={handleLogout}
                            >
                                Đăng xuất
                            </button>
                        </>
                    ) : (
                        <Link
                            to="/login"
                            onClick={closeMenu}
                        >
                            Đăng nhập
                        </Link>
                    )}
                </nav>
            )}

        </header>
    );
}

export default AppHeader;
