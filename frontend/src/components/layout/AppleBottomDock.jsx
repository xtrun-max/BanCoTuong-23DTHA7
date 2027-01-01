import { NavLink } from "react-router";
import { useAuth } from "../../contexts/AuthContext";

function DockIcon({ name }) {
    const props = {
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: "2",
        strokeLinecap: "round",
        strokeLinejoin: "round",
        className: "apple-dock__svg",
        "aria-hidden": true
    };

    switch (name) {
        case "home":
            return (
                <svg {...props}>
                    <path d="M3 10.5L12 3l9 7.5" />
                    <path d="M5 9.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19V9.5" />
                </svg>
            );
        case "rooms":
            return (
                <svg {...props}>
                    <rect x="3" y="3" width="7" height="7" rx="2" />
                    <rect x="14" y="3" width="7" height="7" rx="2" />
                    <rect x="3" y="14" width="7" height="7" rx="2" />
                    <rect x="14" y="14" width="7" height="7" rx="2" />
                </svg>
            );
        case "ai":
            return (
                <svg {...props}>
                    <rect x="6" y="6" width="12" height="12" rx="3" />
                    <path d="M9 1.5v3M15 1.5v3M9 19.5v3M15 19.5v3M1.5 9h3M1.5 15h3M19.5 9h3M19.5 15h3" />
                    <circle cx="12" cy="12" r="2" />
                </svg>
            );
        case "leaderboard":
            return (
                <svg {...props}>
                    <path d="M8 21h8M12 17v4" />
                    <path d="M7 4h10v6a5 5 0 0 1-10 0V4z" />
                    <path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" />
                </svg>
            );
        case "history":
            return (
                <svg {...props}>
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 7v5l3.5 2" />
                </svg>
            );
        case "saved":
            return (
                <svg {...props}>
                    <path d="M6 3.5h12a1 1 0 0 1 1 1V21l-7-4.5L5 21V4.5a1 1 0 0 1 1-1z" />
                </svg>
            );
        case "friends":
            return (
                <svg {...props}>
                    <circle cx="9" cy="8" r="3.2" />
                    <path d="M3.5 19.5c0-3 2.5-5 5.5-5s5.5 2 5.5 5" />
                    <circle cx="16.5" cy="9.5" r="2.5" />
                    <path d="M16.5 14.5c2.2 0 4 1.5 4 4" />
                </svg>
            );
        case "profile":
        default:
            return (
                <svg {...props}>
                    <circle cx="12" cy="8.5" r="3.5" />
                    <path d="M5 19.5c0-3.2 3.1-5.5 7-5.5s7 2.3 7 5.5" />
                </svg>
            );
    }
}

function AppleBottomDock() {
    const { isLoggedIn } = useAuth();

    const publicItems = [
        { to: "/", label: "Trang chủ", icon: "home", tone: "blue", end: true },
        { to: "/rooms", label: "Phòng chơi", icon: "rooms", tone: "indigo" },
        { to: "/game/computer", label: "Đấu máy", icon: "ai", tone: "emerald" },
        { to: "/leaderboard", label: "Xếp hạng", icon: "leaderboard", tone: "amber" }
    ];

    const memberItems = isLoggedIn
        ? [
              { to: "/history", label: "Lịch sử", icon: "history", tone: "sky" },
              { to: "/saved-games", label: "Ván lưu", icon: "saved", tone: "orange" },
              { to: "/friends", label: "Bạn bè", icon: "friends", tone: "rose" }
          ]
        : [];

    const accountItem = isLoggedIn
        ? { to: "/profile", label: "Hồ sơ", icon: "profile", tone: "slate" }
        : { to: "/login", label: "Đăng nhập", icon: "profile", tone: "blue" };

    const renderItem = item => (
        <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
                `apple-dock__item tone-${item.tone} ${isActive ? "is-active" : ""}`
            }
        >
            <span className="apple-dock__icon">
                <DockIcon name={item.icon} />
            </span>
            <span className="apple-dock__label">{item.label}</span>
        </NavLink>
    );

    return (
        <nav className="apple-dock-wrap" aria-label="Thanh chức năng nhanh">
            <div className="apple-dock">
                {publicItems.map(renderItem)}

                {memberItems.length > 0 && (
                    <span className="apple-dock__divider" aria-hidden="true" />
                )}

                {memberItems.map(renderItem)}

                <span className="apple-dock__divider" aria-hidden="true" />

                {renderItem(accountItem)}
            </div>
        </nav>
    );
}

export default AppleBottomDock;
