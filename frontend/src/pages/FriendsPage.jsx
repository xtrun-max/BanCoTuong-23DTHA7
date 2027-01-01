import { useCallback, useEffect, useState } from "react";

import {
    Link,
    Navigate,
    useNavigate,
    useSearchParams
} from "react-router";

import { useAuth } from "../contexts/AuthContext";

import {
    searchUsers,
    sendFriendRequest,
    getFriends,
    getIncomingFriendRequests,
    getOutgoingFriendRequests,
    acceptFriendRequest,
    declineFriendRequest,
    cancelFriendRequest,
    removeFriend
} from "../services/friendService";

import {
    getPendingInvitations,
    acceptInvitation,
    declineInvitation,
    createRoomInvitation
} from "../services/roomService";

import "./FriendsPage.css";

// ========================================================
// AVATAR NGƯỜI CHƠI
// ========================================================

function PlayerAvatar({ player, size = "normal" }) {
    const [imageFailed, setImageFailed] = useState(false);

    const displayName =
        player?.displayName || player?.username || "Người chơi";

    const initial =
        displayName.trim().charAt(0).toUpperCase() || "?";

    const avatarUrl = player?.avatarUrl;

    useEffect(() => {
        setImageFailed(false);
    }, [avatarUrl]);

    return (
        <div className={`friends-avatar friends-avatar-${size}`}>
            {avatarUrl && !imageFailed ? (
                <img
                    src={avatarUrl}
                    alt={`Ảnh đại diện ${displayName}`}
                    onError={() => setImageFailed(true)}
                />
            ) : (
                <span>{initial}</span>
            )}
        </div>
    );
}

// ========================================================
// HÀM ĐỊNH DẠNG NGÀY GIỜ
// ========================================================

function formatDate(dateValue) {
    if (!dateValue) {
        return "";
    }

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
        return "";
    }

    return new Intl.DateTimeFormat("vi-VN", {
        dateStyle: "short",
        timeStyle: "short"
    }).format(date);
}

// ========================================================
// TRANG BẠN BÈ
// ========================================================

function FriendsPage() {
    const { isLoggedIn } = useAuth();

    const navigate = useNavigate();

    const [searchParams] = useSearchParams();

    // ----------------------------------------------------
    // TAB
    // ----------------------------------------------------

    const [activeTab, setActiveTab] = useState("friends");

    // ----------------------------------------------------
    // DỮ LIỆU
    // ----------------------------------------------------

    const [friends, setFriends] = useState([]);
    const [incomingRequests, setIncomingRequests] = useState([]);
    const [outgoingRequests, setOutgoingRequests] = useState([]);
    const [roomInvitations, setRoomInvitations] = useState([]);

    const [searchKeyword, setSearchKeyword] = useState("");
    const [searchResults, setSearchResults] = useState([]);

    // ----------------------------------------------------
    // MỜI VÀO PHÒNG
    // ----------------------------------------------------

    const [roomCode, setRoomCode] = useState(
        () => searchParams.get("roomCode") || ""
    );

    // ----------------------------------------------------
    // TRẠNG THÁI GIAO DIỆN
    // ----------------------------------------------------

    const [loading, setLoading] = useState(true);
    const [searching, setSearching] = useState(false);
    const [busyAction, setBusyAction] = useState("");
    const [confirmRemoveId, setConfirmRemoveId] = useState(null);

    const [notice, setNotice] = useState(null);

    // ====================================================
    // 1. TẢI DỮ LIỆU
    // ====================================================

    const loadData = useCallback(async (silent = false) => {
        if (!silent) {
            setLoading(true);
        }

        try {
            const results = await Promise.allSettled([
                getFriends(),
                getIncomingFriendRequests(),
                getOutgoingFriendRequests(),
                getPendingInvitations()
            ]);

            const [
                friendsResult,
                incomingResult,
                outgoingResult,
                invitationsResult
            ] = results;

            setFriends(
                friendsResult.status === "fulfilled"
                    ? friendsResult.value || []
                    : []
            );

            setIncomingRequests(
                incomingResult.status === "fulfilled"
                    ? incomingResult.value || []
                    : []
            );

            setOutgoingRequests(
                outgoingResult.status === "fulfilled"
                    ? outgoingResult.value || []
                    : []
            );

            setRoomInvitations(
                invitationsResult.status === "fulfilled"
                    ? invitationsResult.value || []
                    : []
            );

            const failed = results.some(
                result => result.status === "rejected"
            );

            if (failed) {
                setNotice({
                    type: "error",
                    message: "Một số dữ liệu chưa tải được. Bạn hãy thử tải lại."
                });
            }
        } finally {
            if (!silent) {
                setLoading(false);
            }
        }
    }, []);

    useEffect(() => {
        loadData();
    }, [loadData]);

    // Cập nhật mã phòng nếu được chuyển đến từ Lobby
    useEffect(() => {
        const code = searchParams.get("roomCode");

        if (code) {
            setRoomCode(code);
        }
    }, [searchParams]);

    // ====================================================
    // 2. THÔNG BÁO
    // ====================================================

    const showNotice = (type, message) => {
        setNotice({ type, message });
    };

    const getErrorMessage = (error) => {
        return error?.message
            || String(error)
            || "Đã xảy ra lỗi. Vui lòng thử lại.";
    };

    // ====================================================
    // 3. TÌM KIẾM NGƯỜI CHƠI
    // ====================================================

    const handleSearch = async (event) => {
        event.preventDefault();

        const keyword = searchKeyword.trim();

        if (keyword.length < 2) {
            showNotice(
                "warning",
                "Vui lòng nhập ít nhất 2 ký tự để tìm kiếm."
            );

            return;
        }

        setSearching(true);
        setNotice(null);

        try {
            const result = await searchUsers(keyword);

            setSearchResults(result || []);
        } catch (error) {
            showNotice("error", getErrorMessage(error));
        } finally {
            setSearching(false);
        }
    };

    // ====================================================
    // 4. GỬI LỜI MỜI KẾT BẠN
    // ====================================================

    const handleSendFriendRequest = async (player) => {
        const actionId = `send-${player.userId}`;

        setBusyAction(actionId);

        try {
            await sendFriendRequest(player.username);

            showNotice(
                "success",
                `Đã gửi lời mời kết bạn đến ${player.username}.`
            );

            await loadData(true);
        } catch (error) {
            showNotice("error", getErrorMessage(error));
        } finally {
            setBusyAction("");
        }
    };

    // ====================================================
    // 5. CHẤP NHẬN LỜI MỜI KẾT BẠN
    // ====================================================

    const handleAcceptFriend = async (request) => {
        const actionId = `accept-friend-${request.friendshipId}`;

        setBusyAction(actionId);

        try {
            await acceptFriendRequest(request.friendshipId);

            showNotice(
                "success",
                `Bạn và ${request.username} đã trở thành bạn bè.`
            );

            await loadData(true);
        } catch (error) {
            showNotice("error", getErrorMessage(error));
        } finally {
            setBusyAction("");
        }
    };

    // ====================================================
    // 6. TỪ CHỐI LỜI MỜI KẾT BẠN
    // ====================================================

    const handleDeclineFriend = async (request) => {
        const actionId = `decline-friend-${request.friendshipId}`;

        setBusyAction(actionId);

        try {
            await declineFriendRequest(request.friendshipId);

            showNotice(
                "success",
                "Đã từ chối lời mời kết bạn."
            );

            await loadData(true);
        } catch (error) {
            showNotice("error", getErrorMessage(error));
        } finally {
            setBusyAction("");
        }
    };

    // ====================================================
    // 7. HỦY LỜI MỜI KẾT BẠN ĐÃ GỬI
    // ====================================================

    const handleCancelRequest = async (request) => {
        const actionId = `cancel-${request.friendshipId}`;

        setBusyAction(actionId);

        try {
            await cancelFriendRequest(request.friendshipId);

            showNotice(
                "success",
                "Đã hủy lời mời kết bạn."
            );

            await loadData(true);
        } catch (error) {
            showNotice("error", getErrorMessage(error));
        } finally {
            setBusyAction("");
        }
    };

    // ====================================================
    // 8. HỦY KẾT BẠN
    // ====================================================

    const handleRemoveFriend = async (friend) => {
        const actionId = `remove-${friend.userId}`;

        setBusyAction(actionId);

        try {
            await removeFriend(friend.userId);

            setConfirmRemoveId(null);

            showNotice(
                "success",
                `Đã hủy kết bạn với ${friend.username}.`
            );

            await loadData(true);
        } catch (error) {
            showNotice("error", getErrorMessage(error));
        } finally {
            setBusyAction("");
        }
    };

    // ====================================================
    // 9. MỜI BẠN VÀO PHÒNG
    // ====================================================

    const handleInviteToRoom = async (friend) => {
        const normalizedRoomCode = roomCode.trim();

        if (!normalizedRoomCode) {
            showNotice(
                "warning",
                "Bạn cần nhập mã phòng trước khi mời bạn bè."
            );

            return;
        }

        const actionId = `invite-room-${friend.userId}`;

        setBusyAction(actionId);

        try {
            await createRoomInvitation(
                normalizedRoomCode,
                friend.username
            );

            showNotice(
                "success",
                `Đã gửi lời mời vào phòng đến ${friend.username}.`
            );
        } catch (error) {
            showNotice("error", getErrorMessage(error));
        } finally {
            setBusyAction("");
        }
    };

    // ====================================================
    // 10. CHẤP NHẬN LỜI MỜI VÀO PHÒNG
    // ====================================================

    const handleAcceptRoomInvitation = async (invitation) => {
        const actionId = `accept-room-${invitation.id}`;

        setBusyAction(actionId);

        try {
            const result = await acceptInvitation(invitation.id);

            const acceptedRoomCode =
                result?.roomCode || invitation.roomCode;

            showNotice(
                "success",
                "Đã chấp nhận lời mời vào phòng."
            );

            navigate(
                `/rooms/${encodeURIComponent(acceptedRoomCode)}`
            );
        } catch (error) {
            showNotice("error", getErrorMessage(error));
        } finally {
            setBusyAction("");
        }
    };

    // ====================================================
    // 11. TỪ CHỐI LỜI MỜI VÀO PHÒNG
    // ====================================================

    const handleDeclineRoomInvitation = async (invitation) => {
        const actionId = `decline-room-${invitation.id}`;

        setBusyAction(actionId);

        try {
            await declineInvitation(invitation.id);

            showNotice(
                "success",
                "Đã từ chối lời mời vào phòng."
            );

            await loadData(true);
        } catch (error) {
            showNotice("error", getErrorMessage(error));
        } finally {
            setBusyAction("");
        }
    };

    // ====================================================
    // 12. XÁC ĐỊNH TRẠNG THÁI KẾT BẠN
    // ====================================================

    const getSearchPlayerStatus = (player) => {
        const isFriend = friends.some(
            friend => friend.userId === player.userId
        );

        if (isFriend) {
            return "friend";
        }

        const outgoing = outgoingRequests.some(
            request => request.userId === player.userId
        );

        if (outgoing) {
            return "outgoing";
        }

        const incoming = incomingRequests.some(
            request => request.userId === player.userId
        );

        if (incoming) {
            return "incoming";
        }

        return "none";
    };

    // ====================================================
    // 13. BẢO VỆ TRANG
    // ====================================================

    if (!isLoggedIn) {
        return (
            <Navigate
                to="/login"
                replace
                state={{ from: "/friends" }}
            />
        );
    }

    // ====================================================
    // 14. GIAO DIỆN
    // ====================================================

    return (
        <main className="friends-page">

            <div className="friends-container">

                {/* HEADER */}
                <section className="friends-heading">
                    <div>
                        <span className="friends-eyebrow">
                            KỲ ĐẠO TRANH HÙNG
                        </span>

                        <h1>Bạn bè</h1>

                        <p>
                            Kết nối kỳ thủ, giao lưu và cùng nhau
                            chinh phục những ván cờ.
                        </p>
                    </div>

                    <div className="friends-heading-icon">
                        <span>♟</span>
                    </div>
                </section>

                {/* THỐNG KÊ */}
                <section className="friends-stats">

                    <div className="friends-stat-card">
                        <span className="friends-stat-icon">♟</span>

                        <div>
                            <strong>{friends.length}</strong>
                            <span>Bạn bè</span>
                        </div>
                    </div>

                    <div className="friends-stat-card">
                        <span className="friends-stat-icon">✉</span>

                        <div>
                            <strong>
                                {incomingRequests.length}
                                {" + "}
                                {roomInvitations.length}
                            </strong>

                            <span>Lời mời đang chờ</span>
                        </div>
                    </div>

                    <div className="friends-stat-card">
                        <span className="friends-stat-icon">↗</span>

                        <div>
                            <strong>{outgoingRequests.length}</strong>
                            <span>Đã gửi lời mời</span>
                        </div>
                    </div>

                </section>

                {/* THÔNG BÁO */}
                {notice && (
                    <div
                        className={`friends-notice friends-notice-${notice.type}`}
                        role="status"
                    >
                        <span>{notice.message}</span>

                        <button
                            type="button"
                            onClick={() => setNotice(null)}
                            aria-label="Đóng thông báo"
                        >
                            ×
                        </button>
                    </div>
                )}

                {/* TABS */}
                <nav className="friends-tabs">

                    <button
                        type="button"
                        className={activeTab === "friends" ? "active" : ""}
                        onClick={() => setActiveTab("friends")}
                    >
                        Bạn bè
                        <span>{friends.length}</span>
                    </button>

                    <button
                        type="button"
                        className={activeTab === "search" ? "active" : ""}
                        onClick={() => setActiveTab("search")}
                    >
                        Tìm người chơi
                    </button>

                    <button
                        type="button"
                        className={activeTab === "requests" ? "active" : ""}
                        onClick={() => setActiveTab("requests")}
                    >
                        Lời mời
                        {(incomingRequests.length + roomInvitations.length) > 0 && (
                            <span>
                                {incomingRequests.length + roomInvitations.length}
                            </span>
                        )}
                    </button>

                </nav>

                {loading ? (
                    <div className="friends-loading">
                        <div className="friends-spinner" />
                        <p>Đang tải dữ liệu bạn bè...</p>
                    </div>
                ) : (
                    <>
                        {/* ==================================
                            TAB 1: BẠN BÈ
                        ================================== */}

                        {activeTab === "friends" && (
                            <section className="friends-content">

                                <div className="friends-section-heading">
                                    <div>
                                        <h2>Danh sách bạn bè</h2>
                                        <p>
                                            Những người chơi đã kết bạn với bạn.
                                        </p>
                                    </div>

                                    <button
                                        type="button"
                                        className="friends-secondary-button"
                                        onClick={() => loadData()}
                                    >
                                        ↻ Tải lại
                                    </button>
                                </div>

                                {/* MÃ PHÒNG */}
                                <div className="friends-room-invite-panel">

                                    <div className="friends-room-invite-info">
                                        <span className="friends-panel-icon">
                                            ⚔
                                        </span>

                                        <div>
                                            <h3>Mời bạn bè vào phòng</h3>
                                            <p>
                                                Nhập mã phòng đang chờ để gửi lời mời
                                                cho một người bạn.
                                            </p>
                                        </div>
                                    </div>

                                    <div className="friends-room-code-control">
                                        <input
                                            type="text"
                                            value={roomCode}
                                            onChange={event =>
                                                setRoomCode(
                                                    event.target.value.toUpperCase()
                                                )
                                            }
                                            placeholder="Nhập mã phòng..."
                                            maxLength={30}
                                            aria-label="Mã phòng cần mời"
                                        />

                                        <Link to="/rooms">
                                            Xem phòng chơi
                                        </Link>
                                    </div>

                                    <p className="friends-hint">
                                        Bạn phải là chủ phòng mới có thể gửi lời mời.
                                        Người nhận cần chấp nhận để tham gia.
                                    </p>

                                </div>

                                {friends.length === 0 ? (
                                    <div className="friends-empty">
                                        <span>♟</span>
                                        <h3>Bạn chưa có bạn bè</h3>
                                        <p>
                                            Hãy tìm kiếm người chơi và gửi lời mời
                                            kết bạn để cùng nhau thi đấu.
                                        </p>

                                        <button
                                            type="button"
                                            onClick={() => setActiveTab("search")}
                                        >
                                            Tìm người chơi
                                        </button>
                                    </div>
                                ) : (
                                    <div className="friends-list">

                                        {friends.map(friend => (
                                            <article
                                                className="friends-player-card"
                                                key={friend.friendshipId}
                                            >
                                                <PlayerAvatar player={friend} />

                                                <div className="friends-player-info">
                                                    <strong>
                                                        {friend.displayName
                                                            || friend.username}
                                                    </strong>

                                                    <span>
                                                        @{friend.username}
                                                    </span>
                                                </div>

                                                <span className="friends-status">
                                                    Bạn bè
                                                </span>

                                                <div className="friends-player-actions">

                                                    <button
                                                        type="button"
                                                        className="friends-invite-button"
                                                        disabled={
                                                            busyAction ===
                                                            `invite-room-${friend.userId}`
                                                        }
                                                        onClick={() =>
                                                            handleInviteToRoom(friend)
                                                        }
                                                    >
                                                        {busyAction ===
                                                        `invite-room-${friend.userId}`
                                                            ? "Đang gửi..."
                                                            : "⚔ Mời chơi"}
                                                    </button>

                                                    {confirmRemoveId === friend.userId ? (
                                                        <div className="friends-confirm-actions">
                                                            <button
                                                                type="button"
                                                                className="friends-danger-button"
                                                                disabled={
                                                                    busyAction ===
                                                                    `remove-${friend.userId}`
                                                                }
                                                                onClick={() =>
                                                                    handleRemoveFriend(friend)
                                                                }
                                                            >
                                                                Xác nhận
                                                            </button>

                                                            <button
                                                                type="button"
                                                                className="friends-text-button"
                                                                onClick={() =>
                                                                    setConfirmRemoveId(null)
                                                                }
                                                            >
                                                                Hủy
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            className="friends-remove-button"
                                                            onClick={() =>
                                                                setConfirmRemoveId(
                                                                    friend.userId
                                                                )
                                                            }
                                                        >
                                                            Hủy kết bạn
                                                        </button>
                                                    )}

                                                </div>
                                            </article>
                                        ))}

                                    </div>
                                )}

                            </section>
                        )}

                        {/* ==================================
                            TAB 2: TÌM KIẾM NGƯỜI CHƠI
                        ================================== */}

                        {activeTab === "search" && (
                            <section className="friends-content">

                                <div className="friends-section-heading">
                                    <div>
                                        <h2>Tìm kiếm kỳ thủ</h2>
                                        <p>
                                            Tìm người chơi bằng username hoặc tên hiển thị.
                                        </p>
                                    </div>
                                </div>

                                <form
                                    className="friends-search-form"
                                    onSubmit={handleSearch}
                                >
                                    <div className="friends-search-input-wrap">
                                        <span>⌕</span>

                                        <input
                                            type="search"
                                            value={searchKeyword}
                                            onChange={event =>
                                                setSearchKeyword(event.target.value)
                                            }
                                            placeholder="Nhập username hoặc tên người chơi..."
                                        />
                                    </div>

                                    <button
                                        type="submit"
                                        disabled={searching}
                                    >
                                        {searching ? "Đang tìm..." : "Tìm kiếm"}
                                    </button>
                                </form>

                                {searchResults.length > 0 ? (
                                    <div className="friends-list">

                                        {searchResults.map(player => {
                                            const status =
                                                getSearchPlayerStatus(player);

                                            return (
                                                <article
                                                    className="friends-player-card"
                                                    key={player.userId}
                                                >
                                                    <PlayerAvatar player={player} />

                                                    <div className="friends-player-info">
                                                        <strong>
                                                            {player.displayName
                                                                || player.username}
                                                        </strong>

                                                        <span>
                                                            @{player.username}
                                                        </span>
                                                    </div>

                                                    <div className="friends-player-actions">

                                                        {status === "friend" && (
                                                            <span className="friends-status">
                                                                Đã là bạn bè
                                                            </span>
                                                        )}

                                                        {status === "outgoing" && (
                                                            <span className="friends-pending">
                                                                Đã gửi lời mời
                                                            </span>
                                                        )}

                                                        {status === "incoming" && (
                                                            <button
                                                                type="button"
                                                                className="friends-invite-button"
                                                                onClick={() =>
                                                                    setActiveTab("requests")
                                                                }
                                                            >
                                                                Xem lời mời
                                                            </button>
                                                        )}

                                                        {status === "none" && (
                                                            <button
                                                                type="button"
                                                                className="friends-invite-button"
                                                                disabled={
                                                                    busyAction ===
                                                                    `send-${player.userId}`
                                                                }
                                                                onClick={() =>
                                                                    handleSendFriendRequest(player)
                                                                }
                                                            >
                                                                {busyAction ===
                                                                `send-${player.userId}`
                                                                    ? "Đang gửi..."
                                                                    : "+ Kết bạn"}
                                                            </button>
                                                        )}

                                                    </div>
                                                </article>
                                            );
                                        })}

                                    </div>
                                ) : (
                                    <div className="friends-empty">
                                        <span>⌕</span>
                                        <h3>
                                            {searching
                                                ? "Đang tìm kiếm..."
                                                : "Chưa có kết quả"}
                                        </h3>
                                        <p>
                                            Nhập ít nhất 2 ký tự rồi nhấn Tìm kiếm.
                                        </p>
                                    </div>
                                )}

                            </section>
                        )}

                        {/* ==================================
                            TAB 3: LỜI MỜI
                        ================================== */}

                        {activeTab === "requests" && (
                            <section className="friends-content">

                                {/* LỜI MỜI KẾT BẠN ĐẾN */}
                                <div className="friends-request-section">

                                    <div className="friends-section-heading">
                                        <div>
                                            <h2>Lời mời kết bạn</h2>
                                            <p>
                                                Những người muốn kết bạn với bạn.
                                            </p>
                                        </div>
                                    </div>

                                    {incomingRequests.length === 0 ? (
                                        <div className="friends-empty friends-empty-small">
                                            <p>
                                                Không có lời mời kết bạn đang chờ.
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="friends-list">
                                            {incomingRequests.map(request => (
                                                <article
                                                    className="friends-player-card"
                                                    key={request.friendshipId}
                                                >
                                                    <PlayerAvatar player={request} />

                                                    <div className="friends-player-info">
                                                        <strong>
                                                            {request.displayName
                                                                || request.username}
                                                        </strong>

                                                        <span>
                                                            @{request.username}
                                                        </span>

                                                        <small>
                                                            {formatDate(request.createdAt)}
                                                        </small>
                                                    </div>

                                                    <div className="friends-player-actions">
                                                        <button
                                                            type="button"
                                                            className="friends-invite-button"
                                                            disabled={
                                                                busyAction ===
                                                                `accept-friend-${request.friendshipId}`
                                                            }
                                                            onClick={() =>
                                                                handleAcceptFriend(request)
                                                            }
                                                        >
                                                            Chấp nhận
                                                        </button>

                                                        <button
                                                            type="button"
                                                            className="friends-remove-button"
                                                            disabled={
                                                                busyAction ===
                                                                `decline-friend-${request.friendshipId}`
                                                            }
                                                            onClick={() =>
                                                                handleDeclineFriend(request)
                                                            }
                                                        >
                                                            Từ chối
                                                        </button>
                                                    </div>
                                                </article>
                                            ))}
                                        </div>
                                    )}

                                </div>

                                {/* LỜI MỜI KẾT BẠN ĐÃ GỬI */}
                                <div className="friends-request-section">

                                    <div className="friends-section-heading">
                                        <div>
                                            <h2>Lời mời đã gửi</h2>
                                            <p>
                                                Những lời mời đang chờ người khác phản hồi.
                                            </p>
                                        </div>
                                    </div>

                                    {outgoingRequests.length === 0 ? (
                                        <div className="friends-empty friends-empty-small">
                                            <p>
                                                Bạn chưa gửi lời mời kết bạn nào đang chờ.
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="friends-list">
                                            {outgoingRequests.map(request => (
                                                <article
                                                    className="friends-player-card"
                                                    key={request.friendshipId}
                                                >
                                                    <PlayerAvatar player={request} />

                                                    <div className="friends-player-info">
                                                        <strong>
                                                            {request.displayName
                                                                || request.username}
                                                        </strong>

                                                        <span>
                                                            @{request.username}
                                                        </span>
                                                    </div>

                                                    <div className="friends-player-actions">
                                                        <span className="friends-pending">
                                                            Đang chờ
                                                        </span>

                                                        <button
                                                            type="button"
                                                            className="friends-remove-button"
                                                            disabled={
                                                                busyAction ===
                                                                `cancel-${request.friendshipId}`
                                                            }
                                                            onClick={() =>
                                                                handleCancelRequest(request)
                                                            }
                                                        >
                                                            Hủy lời mời
                                                        </button>
                                                    </div>
                                                </article>
                                            ))}
                                        </div>
                                    )}

                                </div>

                                {/* LỜI MỜI VÀO PHÒNG */}
                                <div className="friends-request-section">

                                    <div className="friends-section-heading">
                                        <div>
                                            <h2>Lời mời vào phòng</h2>
                                            <p>
                                                Những phòng đang mời bạn tham gia.
                                            </p>
                                        </div>
                                    </div>

                                    {roomInvitations.length === 0 ? (
                                        <div className="friends-empty friends-empty-small">
                                            <p>
                                                Không có lời mời vào phòng đang chờ.
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="friends-room-invitations">
                                            {roomInvitations.map(invitation => (
                                                <article
                                                    className="friends-room-invitation"
                                                    key={invitation.id}
                                                >
                                                    <div className="friends-room-invitation-icon">
                                                        ⚔
                                                    </div>

                                                    <div className="friends-room-invitation-info">
                                                        <strong>
                                                            {invitation.roomName}
                                                        </strong>

                                                        <span>
                                                            Người mời: @
                                                            {invitation.inviterUsername}
                                                        </span>

                                                        <span>
                                                            Mã phòng: {invitation.roomCode}
                                                        </span>

                                                        <small>
                                                            Hết hạn: {formatDate(invitation.expiresAt)}
                                                        </small>
                                                    </div>

                                                    <div className="friends-player-actions">
                                                        <button
                                                            type="button"
                                                            className="friends-invite-button"
                                                            disabled={
                                                                busyAction ===
                                                                `accept-room-${invitation.id}`
                                                            }
                                                            onClick={() =>
                                                                handleAcceptRoomInvitation(invitation)
                                                            }
                                                        >
                                                            Chấp nhận
                                                        </button>

                                                        <button
                                                            type="button"
                                                            className="friends-remove-button"
                                                            disabled={
                                                                busyAction ===
                                                                `decline-room-${invitation.id}`
                                                            }
                                                            onClick={() =>
                                                                handleDeclineRoomInvitation(invitation)
                                                            }
                                                        >
                                                            Từ chối
                                                        </button>
                                                    </div>
                                                </article>
                                            ))}
                                        </div>
                                    )}

                                </div>

                            </section>
                        )}
                    </>
                )}

                {/* FOOTER */}
                <div className="friends-footer">
                    <Link to="/rooms">
                        ← Quay lại phòng chơi
                    </Link>
                </div>

            </div>
        </main>
    );
}

export default FriendsPage;