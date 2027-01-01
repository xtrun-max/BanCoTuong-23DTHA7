
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { useAuth } from "../contexts/AuthContext";
import { useRoomRealtime } from "../hooks/useRoomRealtime";

import { getFriends } from "../services/friendService";

import {
    getRoomLobby,
    setRoomReady,
    startRoomMatch,
    leaveRoom,
    closeRoom,
    kickRoomMember,
    updateRoom,
    createRoomInvitation
} from "../services/roomService";

import RoomChat from "../components/chat/RoomChat";

import "./RoomLobbyPage.css";

// ========================================================
// FORMAT THỜI GIAN
// ========================================================

function formatTime(seconds) {
    const value = Number(seconds) || 0;
    const minutes = Math.floor(value / 60);
    const remaining = value % 60;

    return remaining > 0
        ? `${minutes} phút ${remaining} giây`
        : `${minutes} phút`;
}

// ========================================================
// HIỂN THỊ TRẠNG THÁI PHÒNG
// ========================================================

function getRoomStatusLabel(status) {
    switch (status) {
        case "WAITING":
            return "Đang chờ";
        case "PLAYING":
            return "Đang thi đấu";
        case "FINISHED":
            return "Đã kết thúc";
        default:
            return status || "Không xác định";
    }
}

// ========================================================
// ROOM LOBBY PAGE
// ========================================================

function RoomLobbyPage() {
    const { roomCode } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();

    // ====================================================
    // 1. TRẠNG THÁI LOBBY
    // ====================================================

    const [lobby, setLobby] = useState(null);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);

    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    // ====================================================
    // 2. TRẠNG THÁI CHỈNH SỬA PHÒNG
    // ====================================================

    const [showEditForm, setShowEditForm] = useState(false);
    const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);

    const [editRoomName, setEditRoomName] = useState("");
    const [editVisibility, setEditVisibility] = useState("PUBLIC");
    const [editTimeLimit, setEditTimeLimit] = useState("600");
    const [editIncrement, setEditIncrement] = useState("0");

    const [changePassword, setChangePassword] = useState(false);
    const [newPassword, setNewPassword] = useState("");

    // ====================================================
    // 3. TRẠNG THÁI MỜI BẠN BÈ
    // ====================================================

    const [showInviteFriends, setShowInviteFriends] = useState(false);

    const [friends, setFriends] = useState([]);
    const [friendsLoading, setFriendsLoading] = useState(false);

    const [friendSearch, setFriendSearch] = useState("");

    const [invitingFriendId, setInvitingFriendId] = useState(null);

    // Lưu ID những người đã được gửi lời mời trong phiên Lobby này.
    const [sentInvitationUserIds, setSentInvitationUserIds] = useState([]);

    const [inviteModalError, setInviteModalError] = useState("");
    const [inviteModalNotice, setInviteModalNotice] = useState("");

    // ====================================================
    // 4. TẢI VÀ CẬP NHẬT LOBBY
    // ====================================================

    const refreshLobby = useCallback(async () => {
        const data = await getRoomLobby(roomCode);

        setLobby(data);
        setError("");

        return data;
    }, [roomCode]);

    useEffect(() => {
        let active = true;
        let requestRunning = false;

        const loadLobby = async () => {
            if (requestRunning || !active) return;

            requestRunning = true;

            try {
                const data = await getRoomLobby(roomCode);

                if (!active) return;

                setLobby(data);
                setError("");
                setLoading(false);

                // Khi trận đấu bắt đầu, tự động chuyển đến bàn cờ.
                if (data.room?.roomStatus === "PLAYING") {
                    navigate(`/game/online/${roomCode}`, {
                        replace: true
                    });
                }

            } catch (err) {
                if (!active) return;

                setError(
                    err.message || "Không thể tải thông tin phòng."
                );

                setLoading(false);

            } finally {
                requestRunning = false;
            }
        };

        loadLobby();

        // Fallback đồng bộ chậm 10s (chính là WebSocket realtime bên dưới)
        const timer = setInterval(loadLobby, 10000);

        return () => {
            active = false;
            clearInterval(timer);
        };

    }, [roomCode, navigate]);

    // Nhận sự kiện realtime của phòng chờ qua WebSocket
    const handleLobbyEvent = useCallback(() => {
        if (!roomCode) return;
        getRoomLobby(roomCode)
            .then(data => {
                setLobby(data);
                setError("");
                if (data.room?.roomStatus === "PLAYING") {
                    navigate(`/game/online/${roomCode}`, { replace: true });
                }
            })
            .catch(() => {});
    }, [roomCode, navigate]);

    useRoomRealtime(
        roomCode ? `/topic/rooms/${roomCode.toUpperCase()}/lobby` : null,
        handleLobbyEvent,
        Boolean(roomCode)
    );

    // ====================================================
    // 5. THÔNG TIN PHÒNG VÀ NGƯỜI CHƠI
    // ====================================================

    const currentRoom = lobby?.room;

    const members = lobby?.members || [];

    const myMember = members.find(member =>
        String(member.userId) === String(user?.id)
    );

    const isHost = Boolean(myMember?.host);

    const otherMembers = members.filter(member =>
        String(member.userId) !== String(user?.id)
    );

    const hasOtherPlayers = otherMembers.length > 0;

    // Chủ phòng là người cuối cùng trong phòng chờ:
    // khi rời phòng thì phải đóng phòng.
    const shouldDissolveRoomOnLeave =
        isHost &&
        !hasOtherPlayers &&
        currentRoom?.roomStatus !== "PLAYING";

    const redPlayer = members.find(
        member => member.playerColor === "RED"
    );

    const blackPlayer = members.find(
        member => member.playerColor === "BLACK"
    );

    // ====================================================
    // 6. ĐIỀU KIỆN MỜI BẠN
    // ====================================================

    const roomHasSpace = Boolean(
        currentRoom &&
        Number(currentRoom.currentPlayers) <
        Number(currentRoom.maxPlayers ?? 2)
    );

    const canInviteFriends =
        isHost &&
        currentRoom?.roomStatus === "WAITING" &&
        roomHasSpace;

    // Không hiển thị những người đã có mặt trong phòng.
    const roomMemberIds = new Set(
        members.map(member => String(member.userId))
    );

    // Lọc danh sách bạn bè theo username hoặc displayName.
    const filteredInviteFriends = friends.filter(friend => {
        const alreadyInRoom = roomMemberIds.has(
            String(friend.userId)
        );

        const keyword = friendSearch.trim().toLowerCase();

        const searchText = [
            friend.username,
            friend.displayName
        ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();

        return (
            !alreadyInRoom &&
            searchText.includes(keyword)
        );
    });

    // ====================================================
    // 7. SAO CHÉP MÃ PHÒNG
    // ====================================================

    const handleCopyRoomCode = async () => {
        try {
            await navigator.clipboard.writeText(
                currentRoom.roomCode
            );

            setError("");
            setNotice("Đã sao chép mã phòng.");

        } catch {
            setError(
                "Không thể sao chép mã phòng. Bạn hãy sao chép thủ công."
            );
        }
    };

    // ====================================================
    // 8. MỞ DANH SÁCH BẠN BÈ
    // ====================================================

    const handleOpenInviteFriends = async () => {
        if (!isHost) {
            setError("Chỉ chủ phòng mới có thể mời bạn bè.");
            return;
        }

        if (currentRoom?.roomStatus !== "WAITING") {
            setError("Chỉ có thể mời bạn khi phòng đang chờ.");
            return;
        }

        if (!roomHasSpace) {
            setError("Phòng đã đủ người chơi.");
            return;
        }

        setShowInviteFriends(true);

        setFriendsLoading(true);
        setFriendSearch("");

        setInviteModalError("");
        setInviteModalNotice("");

        try {
            const result = await getFriends();

            setFriends(
                Array.isArray(result) ? result : []
            );

        } catch (err) {
            setInviteModalError(
                err.message || "Không thể tải danh sách bạn bè."
            );

        } finally {
            setFriendsLoading(false);
        }
    };

    // ====================================================
    // 9. GỬI LỜI MỜI CHO BẠN BÈ
    // ====================================================

    const handleInviteFriend = async friend => {
        if (!canInviteFriends) {
            setInviteModalError(
                "Phòng không còn khả năng nhận lời mời."
            );
            return;
        }

        if (invitingFriendId !== null) {
            return;
        }

        const friendId = String(friend.userId);

        // Không cho mời người đã trong phòng.
        if (roomMemberIds.has(friendId)) {
            setInviteModalError(
                "Người chơi này đã ở trong phòng."
            );
            return;
        }

        // Không gửi lại lời mời trong cùng phiên Lobby.
        if (
            sentInvitationUserIds.some(
                id => String(id) === friendId
            )
        ) {
            return;
        }

        try {
            setInvitingFriendId(friendId);

            setInviteModalError("");
            setInviteModalNotice("");

            // Gọi API mời vào phòng hiện có.
            await createRoomInvitation(
                roomCode,
                friend.username
            );

            setSentInvitationUserIds(previous => {
                if (
                    previous.some(id => String(id) === friendId)
                ) {
                    return previous;
                }

                return [...previous, friendId];
            });

            const displayName =
                friend.displayName || friend.username;

            const successMessage =
                `Đã gửi lời mời vào phòng đến ${displayName}.`;

            setInviteModalNotice(successMessage);
            setNotice(successMessage);

        } catch (err) {
            setInviteModalError(
                err.message || "Không thể gửi lời mời vào phòng."
            );

        } finally {
            setInvitingFriendId(null);
        }
    };

    // ====================================================
    // 10. ĐÁNH DẤU SẴN SÀNG
    // ====================================================

    const handleReady = async () => {
        if (!myMember || busy) return;

        try {
            setBusy(true);

            setError("");
            setNotice("");

            const result = await setRoomReady(
                roomCode,
                !myMember.ready
            );

            setLobby(result);

            setNotice(
                myMember.ready
                    ? "Bạn đã hủy trạng thái sẵn sàng."
                    : "Bạn đã sẵn sàng thi đấu."
            );

        } catch (err) {
            setError(
                err.message || "Không thể cập nhật trạng thái."
            );

        } finally {
            setBusy(false);
        }
    };

    // ====================================================
    // 11. BẮT ĐẦU TRẬN ĐẤU
    // ====================================================

    const handleStartMatch = async () => {
        if (!lobby?.canStart || busy) return;

        try {
            setBusy(true);

            setError("");
            setNotice("");

            await startRoomMatch(roomCode);

            navigate(`/game/online/${roomCode}`);

        } catch (err) {
            setError(
                err.message || "Không thể bắt đầu trận đấu."
            );

            await refreshLobby().catch(() => {});

        } finally {
            setBusy(false);
        }
    };

    // ====================================================
    // 12. LOẠI THÀNH VIÊN
    // ====================================================

    const handleKickMember = async member => {
        const accepted = window.confirm(
            `Bạn có chắc muốn loại ${member.username} khỏi phòng?`
        );

        if (!accepted || busy) return;

        try {
            setBusy(true);

            setError("");
            setNotice("");

            const result = await kickRoomMember(
                roomCode,
                member.userId
            );

            setNotice(
                result.message || "Đã loại thành viên."
            );

            await refreshLobby();

        } catch (err) {
            setError(
                err.message || "Không thể loại thành viên."
            );

        } finally {
            setBusy(false);
        }
    };

    // ====================================================
    // 13. MỞ FORM CHỈNH SỬA PHÒNG
    // ====================================================

    const openEditForm = () => {
        if (!currentRoom) return;

        setEditRoomName(currentRoom.roomName);
        setEditVisibility(currentRoom.visibility);
        setEditTimeLimit(
            String(currentRoom.timeLimitSeconds)
        );
        setEditIncrement(
            String(currentRoom.incrementSeconds)
        );

        setChangePassword(false);
        setNewPassword("");

        setShowEditForm(true);

        setError("");
        setNotice("");
    };

    // ====================================================
    // 14. CẬP NHẬT PHÒNG
    // ====================================================

    const handleUpdateRoom = async event => {
        event.preventDefault();

        if (!editRoomName.trim()) {
            setError("Tên phòng không được để trống.");
            return;
        }

        if (
            changePassword &&
            newPassword.length > 0 &&
            newPassword.length < 4
        ) {
            setError(
                "Mật khẩu mới phải có ít nhất 4 ký tự."
            );
            return;
        }

        const payload = {
            roomName: editRoomName.trim(),
            visibility: editVisibility,
            timeLimitSeconds: Number(editTimeLimit),
            incrementSeconds: Number(editIncrement)
        };

        if (changePassword) {
            // Để trống có nghĩa là xóa mật khẩu hiện tại.
            payload.password = newPassword;
        }

        try {
            setBusy(true);

            setError("");
            setNotice("");

            const result = await updateRoom(
                roomCode,
                payload
            );

            setShowEditForm(false);

            setNotice(
                result.message || "Cập nhật phòng thành công."
            );

            await refreshLobby();

        } catch (err) {
            setError(
                err.message || "Không thể cập nhật phòng."
            );

        } finally {
            setBusy(false);
        }
    };

    // ====================================================
    // 15. ĐÓNG PHÒNG
    // ====================================================

    const handleCloseRoom = async () => {
        const accepted = window.confirm(
            "Bạn có chắc chắn muốn đóng phòng này không? " +
            "Tất cả thành viên sẽ bị đưa ra khỏi phòng."
        );

        if (!accepted || busy) return;

        try {
            setBusy(true);

            setError("");
            setNotice("");

            await closeRoom(roomCode);

            navigate("/rooms", {
                replace: true
            });

        } catch (err) {
            setError(
                err.message || "Không thể đóng phòng."
            );

        } finally {
            setBusy(false);
        }
    };

    // ====================================================
    // 16. MỞ HỘP THOẠI XÁC NHẬN RỜI PHÒNG
    // ====================================================

    const openLeaveConfirm = () => {
        if (busy) return;

        setError("");
        setNotice("");

        setShowLeaveConfirm(true);
    };

    // ====================================================
    // 17. XÁC NHẬN RỜI PHÒNG
    // ====================================================

    const handleConfirmLeave = async () => {
        if (busy) return;

        try {
            setBusy(true);

            setError("");
            setNotice("");

            const result = await leaveRoom(roomCode);

            setShowLeaveConfirm(false);

            if (result?.membershipRetained) {
                navigate(
                    `/game/online/${roomCode}`,
                    { replace: true }
                );
            } else {
                navigate("/rooms", {
                    replace: true
                });
            }

        } catch (err) {
            setError(
                err.message || "Không thể rời khỏi phòng."
            );

            setShowLeaveConfirm(false);

        } finally {
            setBusy(false);
        }
    };

    // ====================================================
    // 18. LOADING
    // ====================================================

    if (loading) {
        return (
            <main className="rl-page">
                <div className="rl-state-card">
                    <span className="rl-loading-mark">象</span>

                    <h2>Đang tải phòng chơi</h2>

                    <p>
                        Đang đồng bộ thông tin phòng và người chơi...
                    </p>
                </div>
            </main>
        );
    }

    // ====================================================
    // 19. ERROR
    // ====================================================

    if (!lobby || !currentRoom) {
        return (
            <main className="rl-page">
                <div className="rl-state-card rl-state-card--error">
                    <span className="rl-state-icon">!</span>

                    <h2>Không thể vào phòng</h2>

                    <p>
                        {error || "Không tìm thấy thông tin phòng."}
                    </p>

                    <Link
                        to="/rooms"
                        className="rl-button rl-button--primary"
                    >
                        Quay lại danh sách phòng
                    </Link>
                </div>
            </main>
        );
    }

    // ====================================================
    // 20. TRẠNG THÁI PHÒNG
    // ====================================================

    const roomStatusClass =
        currentRoom.roomStatus === "WAITING"
            ? "waiting"
            : currentRoom.roomStatus === "PLAYING"
                ? "playing"
                : "finished";

    // ====================================================
    // 21. RENDER NGƯỜI CHƠI
    // ====================================================

    const renderPlayerSlot = (color, member) => {
        const isRed = color === "RED";

        const playerDisplayName =
            member?.displayName ||
            member?.username ||
            "Người chơi";

        const playerInitial =
            playerDisplayName.trim().charAt(0).toUpperCase() || "?";

        return (
            <article
                className={`rl-player-card ${
                    isRed
                        ? "rl-player-card--red"
                        : "rl-player-card--black"
                } ${
                    member ? "" : "rl-player-card--empty"
                }`}
                key={color}
            >
                <div className="rl-player-card__top">
                    <span
                        className={`rl-piece-badge ${
                            isRed
                                ? "rl-piece-badge--red"
                                : "rl-piece-badge--black"
                        }`}
                    >
                        {isRed ? "帥" : "將"}
                    </span>

                    <span
                        className={`rl-color-label ${
                            isRed
                                ? "rl-color-label--red"
                                : "rl-color-label--black"
                        }`}
                    >
                        QUÂN {isRed ? "ĐỎ" : "ĐEN"}
                    </span>

                    {member?.host && (
                        <span className="rl-host-tag">
                            CHỦ PHÒNG
                        </span>
                    )}
                </div>

                {member ? (
                    <>
                        <div className="rl-player-identity">
                            <div className="rl-player-avatar">
                                <span>{playerInitial}</span>

                                {member.avatarUrl && (
                                    <img
                                        src={member.avatarUrl}
                                        alt={`Avatar ${playerDisplayName}`}
                                        onError={event => {
                                            event.currentTarget.style.display = "none";
                                        }}
                                    />
                                )}
                            </div>

                            <div className="rl-player-name-wrap">
                                <h3>{playerDisplayName}</h3>

                                <p>@{member.username}</p>

                                <p>
                                    {member.host
                                        ? "Chủ phòng"
                                        : "Người chơi"}

                                    {String(member.userId) === String(user?.id)
                                        ? " · Bạn"
                                        : ""}
                                </p>
                            </div>
                        </div>

                        <div className="rl-player-card__bottom">
                            <span
                                className={`rl-ready-pill ${
                                    member.ready
                                        ? "is-ready"
                                        : "is-not-ready"
                                }`}
                            >
                                <span className="rl-ready-dot" />

                                {member.ready
                                    ? "Đã sẵn sàng"
                                    : "Chưa sẵn sàng"}
                            </span>

                            {isHost &&
                                !member.host &&
                                currentRoom.roomStatus === "WAITING" && (
                                    <button
                                        type="button"
                                        className="rl-text-button rl-text-button--danger"
                                        disabled={busy}
                                        onClick={() =>
                                            handleKickMember(member)
                                        }
                                    >
                                        Loại người chơi
                                    </button>
                                )}
                        </div>
                    </>
                ) : (
                    <div className="rl-empty-player">
                        <span className="rl-empty-player__icon">♟</span>

                        <h3>Đang chờ đối thủ</h3>

                        <p>
                            Chia sẻ mã phòng để bạn bè tham gia.
                        </p>
                    </div>
                )}
            </article>
        );
    };

    // ====================================================
    // 22. GIAO DIỆN CHÍNH
    // ====================================================

    return (
        <main className="rl-page">
            <div className="rl-page-glow rl-page-glow--one" />
            <div className="rl-page-glow rl-page-glow--two" />

            {/* HEADER */}
            <header className="rl-header">
                <div className="rl-brand-lockup">
                    <div className="rl-brand-mark">象</div>

                    <div>
                        <span className="rl-eyebrow">
                            KỲ ĐẠO TRANH HÙNG
                        </span>

                        <h1>Thông tin phòng</h1>

                        <p>
                            Thiết lập đội hình và chuẩn bị cho trận đấu
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    className="rl-back-link"
                    onClick={openLeaveConfirm}
                    disabled={busy}
                >
                    <span aria-hidden="true">←</span>
                    Quay lại danh sách phòng
                </button>
            </header>

            {/* THÔNG BÁO */}
            {error && (
                <div
                    className="rl-feedback rl-feedback--error"
                    role="alert"
                >
                    <span>!</span>
                    {error}
                </div>
            )}

            {notice && (
                <div
                    className="rl-feedback rl-feedback--success"
                    role="status"
                >
                    <span>✓</span>
                    {notice}
                </div>
            )}

            {/* THÔNG TIN PHÒNG */}
            <section className="rl-room-hero">
                <div className="rl-room-hero__main">
                    <div className="rl-room-title-line">
                        <span className="rl-eyebrow">
                            PHÒNG ĐẤU TRỰC TUYẾN
                        </span>

                        <span
                            className={`rl-status-pill rl-status-pill--${roomStatusClass}`}
                        >
                            <span className="rl-status-dot" />
                            {getRoomStatusLabel(currentRoom.roomStatus)}
                        </span>
                    </div>

                    <h2>{currentRoom.roomName}</h2>

                    <p>
                        {currentRoom.visibility === "PRIVATE"
                            ? "Phòng riêng tư · Chỉ người được chia sẻ mới có thể tham gia"
                            : "Phòng công khai · Người chơi có thể tìm thấy trong danh sách phòng"}
                    </p>
                </div>

                <div className="rl-room-code-box">
                    <span>MÃ PHÒNG</span>

                    <div className="rl-room-code-row">
                        <strong>{currentRoom.roomCode}</strong>

                        <button
                            type="button"
                            className="rl-copy-button"
                            onClick={handleCopyRoomCode}
                            aria-label="Sao chép mã phòng"
                            title="Sao chép mã phòng"
                        >
                            <span aria-hidden="true">▢</span>
                            <span>Sao chép</span>
                        </button>
                    </div>
                </div>
            </section>

            {/* THIẾT LẬP TRẬN ĐẤU */}
            <section className="rl-section rl-room-details">
                <div className="rl-section-heading">
                    <div>
                        <span className="rl-eyebrow">
                            ROOM DETAILS
                        </span>

                        <h2>Thiết lập trận đấu</h2>
                    </div>

                    <span className="rl-section-caption">
                        Thông tin cấu hình hiện tại
                    </span>
                </div>

                <div className="rl-detail-grid">
                    <div className="rl-detail-card">
                        <span className="rl-detail-icon">◷</span>

                        <div>
                            <span className="rl-detail-label">
                                Thời gian mỗi bên
                            </span>

                            <strong>
                                {formatTime(currentRoom.timeLimitSeconds)}
                            </strong>
                        </div>
                    </div>

                    <div className="rl-detail-card">
                        <span className="rl-detail-icon">＋</span>

                        <div>
                            <span className="rl-detail-label">
                                Cộng thêm mỗi nước
                            </span>

                            <strong>
                                {currentRoom.incrementSeconds} giây
                            </strong>
                        </div>
                    </div>

                    <div className="rl-detail-card">
                        <span className="rl-detail-icon">♙</span>

                        <div>
                            <span className="rl-detail-label">
                                Số người chơi
                            </span>

                            <strong>
                                {currentRoom.currentPlayers}/{currentRoom.maxPlayers}
                            </strong>
                        </div>
                    </div>

                    <div className="rl-detail-card">
                        <span className="rl-detail-icon">⌑</span>

                        <div>
                            <span className="rl-detail-label">
                                Bảo vệ phòng
                            </span>

                            <strong>
                                {currentRoom.hasPassword
                                    ? "Có mật khẩu"
                                    : "Không có mật khẩu"}
                            </strong>
                        </div>
                    </div>
                </div>
            </section>

            {/* NGƯỜI CHƠI */}
            <section className="rl-section rl-players-section">
                <div className="rl-section-heading">
                    <div>
                        <span className="rl-eyebrow">PLAYERS</span>
                        <h2>Người chơi trong phòng</h2>
                    </div>

                    <div className="rl-player-heading-actions">
                        <span className="rl-player-count">
                            <strong>
                                {currentRoom.currentPlayers}
                            </strong>
                            /{currentRoom.maxPlayers} người
                        </span>

                        {isHost &&
                            currentRoom.roomStatus === "WAITING" && (
                                <button
                                    type="button"
                                    className="rl-button rl-button--gold rl-invite-trigger"
                                    onClick={handleOpenInviteFriends}
                                    disabled={!roomHasSpace || busy}
                                >
                                    <span aria-hidden="true">＋</span>

                                    {roomHasSpace
                                        ? "Mời bạn bè"
                                        : "Phòng đã đủ người"}
                                </button>
                            )}
                    </div>
                </div>

                <div className="rl-player-grid">
                    {renderPlayerSlot("RED", redPlayer)}
                    {renderPlayerSlot("BLACK", blackPlayer)}
                </div>
            </section>

            {/* CHAT PHÒNG */}
            <section className="rl-section rl-chat-section">
                <RoomChat roomCode={roomCode} />
            </section>

            {/* TRẠNG THÁI SẴN SÀNG */}
            <section className="rl-ready-panel">
                <div className="rl-ready-panel__copy">
                    <span className="rl-eyebrow">
                        MATCH READINESS
                    </span>

                    <h2>
                        {lobby.allReady
                            ? "Hai kỳ thủ đã sẵn sàng"
                            : "Sẵn sàng bước vào trận đấu?"}
                    </h2>

                    <p>
                        {lobby.allReady
                            ? "Cả hai người chơi đã xác nhận. Chủ phòng có thể bắt đầu trận đấu."
                            : "Cả hai người chơi cần nhấn sẵn sàng trước khi chủ phòng bắt đầu."}
                    </p>
                </div>

                <div className="rl-ready-panel__actions">
                    <button
                        type="button"
                        className={`rl-button ${
                            myMember?.ready
                                ? "rl-button--muted"
                                : "rl-button--primary"
                        }`}
                        onClick={handleReady}
                        disabled={
                            busy ||
                            !myMember ||
                            currentRoom.roomStatus !== "WAITING"
                        }
                    >
                        {busy
                            ? "Đang xử lý..."
                            : myMember?.ready
                                ? "Hủy sẵn sàng"
                                : "Tôi đã sẵn sàng"}
                    </button>

                    {isHost && (
                        <button
                            type="button"
                            className="rl-button rl-button--gold"
                            onClick={handleStartMatch}
                            disabled={busy || !lobby.canStart}
                        >
                            {busy
                                ? "Đang bắt đầu..."
                                : "Bắt đầu trận đấu"}

                            <span aria-hidden="true">→</span>
                        </button>
                    )}
                </div>
            </section>

            {/* QUẢN LÝ PHÒNG */}
            {isHost && currentRoom.roomStatus === "WAITING" && (
                <section className="rl-management-panel">
                    <div>
                        <span className="rl-eyebrow">
                            HOST CONTROL
                        </span>

                        <h2>Quản lý phòng</h2>

                        <p>
                            Chủ phòng có thể thay đổi cài đặt hoặc đóng phòng chờ.
                        </p>
                    </div>

                    <div className="rl-management-actions">
                        <button
                            type="button"
                            className="rl-button rl-button--outline"
                            onClick={openEditForm}
                            disabled={busy}
                        >
                            <span aria-hidden="true">⚙</span>
                            Chỉnh sửa phòng
                        </button>

                        <button
                            type="button"
                            className="rl-button rl-button--danger-outline"
                            onClick={handleCloseRoom}
                            disabled={busy}
                        >
                            Đóng phòng
                        </button>
                    </div>
                </section>
            )}

            {/* FOOTER */}
            <footer className="rl-footer">
                <button
                    type="button"
                    className="rl-button rl-button--leave"
                    onClick={openLeaveConfirm}
                    disabled={busy}
                >
                    ← Rời phòng
                </button>

                <span>
                    <span className="rl-sync-dot" />
                    Phòng tự động đồng bộ mỗi 2,5 giây
                </span>
            </footer>

            {/* ==================================================
                MODAL MỜI BẠN BÈ
            ================================================== */}

            {showInviteFriends && (
                <div
                    className="rl-modal-backdrop"
                    onMouseDown={event => {
                        if (
                            event.target === event.currentTarget &&
                            invitingFriendId === null &&
                            !friendsLoading
                        ) {
                            setShowInviteFriends(false);
                        }
                    }}
                >
                    <section
                        className="rl-invite-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="rl-invite-title"
                    >
                        {/* HEADER */}
                        <div className="rl-modal-heading">
                            <div>
                                <span className="rl-eyebrow">
                                    INVITE YOUR FRIENDS
                                </span>

                                <h2 id="rl-invite-title">
                                    Mời bạn bè vào phòng
                                </h2>

                                <p>
                                    Chọn một người bạn để gửi lời mời thi đấu.
                                </p>
                            </div>

                            <button
                                type="button"
                                className="rl-modal-close"
                                onClick={() => setShowInviteFriends(false)}
                                disabled={invitingFriendId !== null}
                                aria-label="Đóng cửa sổ"
                            >
                                ×
                            </button>
                        </div>

                        {/* THÔNG TIN PHÒNG */}
                        <div className="rl-invite-room-summary">
                            <div>
                                <span>TÊN PHÒNG</span>
                                <strong>{currentRoom.roomName}</strong>
                            </div>

                            <div>
                                <span>MÃ PHÒNG</span>
                                <strong>{currentRoom.roomCode}</strong>
                            </div>
                        </div>

                        {/* TÌM KIẾM */}
                        <div className="rl-invite-search">
                            <span aria-hidden="true">⌕</span>

                            <input
                                type="search"
                                value={friendSearch}
                                onChange={event =>
                                    setFriendSearch(event.target.value)
                                }
                                placeholder="Tìm theo tên hoặc username..."
                                aria-label="Tìm kiếm bạn bè"
                            />
                        </div>

                        {/* LỖI */}
                        {inviteModalError && (
                            <div
                                className="rl-invite-message rl-invite-message--error"
                                role="alert"
                            >
                                {inviteModalError}
                            </div>
                        )}

                        {/* THÀNH CÔNG */}
                        {inviteModalNotice && (
                            <div
                                className="rl-invite-message rl-invite-message--success"
                                role="status"
                            >
                                ✓ {inviteModalNotice}
                            </div>
                        )}

                        {/* LOADING */}
                        {friendsLoading ? (
                            <div className="rl-invite-empty">
                                Đang tải danh sách bạn bè...
                            </div>
                        ) : friends.length === 0 ? (
                            <div className="rl-invite-empty">
                                <span>♟</span>

                                <h3>Bạn chưa có bạn bè</h3>

                                <p>
                                    Hãy kết bạn trước để có thể mời người chơi vào phòng.
                                </p>

                                <Link
                                    to="/friends"
                                    className="rl-button rl-button--outline"
                                >
                                    Quản lý bạn bè
                                </Link>
                            </div>
                        ) : filteredInviteFriends.length === 0 ? (
                            <div className="rl-invite-empty">
                                <span>♟</span>

                                <h3>Không tìm thấy bạn bè</h3>

                                <p>
                                    Có thể không có kết quả phù hợp hoặc tất cả
                                    bạn bè đã ở trong phòng.
                                </p>
                            </div>
                        ) : (
                            <div className="rl-invite-friend-list">
                                {filteredInviteFriends.map(friend => {
                                    const friendId = String(friend.userId);

                                    const alreadySent =
                                        sentInvitationUserIds.some(
                                            id => String(id) === friendId
                                        );

                                    const isSending =
                                        invitingFriendId === friendId;

                                    const displayName =
                                        friend.displayName ||
                                        friend.username ||
                                        "Người chơi";

                                    const initial =
                                        displayName.trim().charAt(0).toUpperCase()
                                        || "?";

                                    return (
                                        <article
                                            className="rl-invite-friend-row"
                                            key={
                                                friend.friendshipId ||
                                                friend.userId
                                            }
                                        >
                                            {/* AVATAR */}
                                            <div className="rl-invite-avatar">
                                                <span>{initial}</span>

                                                {friend.avatarUrl && (
                                                    <img
                                                        src={friend.avatarUrl}
                                                        alt={`Avatar ${displayName}`}
                                                        onError={event => {
                                                            event.currentTarget.style.display = "none";
                                                        }}
                                                    />
                                                )}
                                            </div>

                                            {/* THÔNG TIN */}
                                            <div className="rl-invite-friend-info">
                                                <strong>{displayName}</strong>

                                                <span>
                                                    @{friend.username}
                                                </span>
                                            </div>

                                            {/* NÚT MỜI */}
                                            <button
                                                type="button"
                                                className={`rl-invite-send-button ${
                                                    alreadySent ? "is-sent" : ""
                                                }`}
                                                disabled={
                                                    alreadySent ||
                                                    invitingFriendId !== null ||
                                                    busy ||
                                                    !canInviteFriends
                                                }
                                                onClick={() =>
                                                    handleInviteFriend(friend)
                                                }
                                            >
                                                {alreadySent
                                                    ? "✓ Đã gửi"
                                                    : isSending
                                                        ? "Đang gửi..."
                                                        : "Mời vào phòng"}
                                            </button>
                                        </article>
                                    );
                                })}
                            </div>
                        )}

                        {/* FOOTER MODAL */}
                        <div className="rl-invite-footer">
                            <span>
                                Người được mời cần chấp nhận để tham gia phòng.
                            </span>

                            <button
                                type="button"
                                className="rl-button rl-button--muted"
                                onClick={() => setShowInviteFriends(false)}
                                disabled={invitingFriendId !== null}
                            >
                                Đóng
                            </button>
                        </div>
                    </section>
                </div>
            )}

            {/* ==================================================
                MODAL CHỈNH SỬA PHÒNG
            ================================================== */}

            {showEditForm && (
                <div className="rl-modal-backdrop">
                    <section
                        className="rl-edit-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="rl-edit-title"
                    >
                        <div className="rl-modal-heading">
                            <div>
                                <span className="rl-eyebrow">
                                    ROOM SETTINGS
                                </span>

                                <h2 id="rl-edit-title">
                                    Chỉnh sửa phòng
                                </h2>

                                <p>
                                    Cập nhật thông tin và luật thời gian của phòng.
                                </p>
                            </div>

                            <button
                                type="button"
                                className="rl-modal-close"
                                onClick={() => setShowEditForm(false)}
                                disabled={busy}
                                aria-label="Đóng cửa sổ"
                            >
                                ×
                            </button>
                        </div>

                        <form
                            className="rl-edit-form"
                            onSubmit={handleUpdateRoom}
                        >
                            <div className="rl-form-field">
                                <label htmlFor="rl-edit-room-name">
                                    Tên phòng
                                </label>

                                <input
                                    id="rl-edit-room-name"
                                    value={editRoomName}
                                    onChange={event =>
                                        setEditRoomName(event.target.value)
                                    }
                                    maxLength={100}
                                    required
                                />
                            </div>

                            <div className="rl-form-row">
                                <div className="rl-form-field">
                                    <label htmlFor="rl-edit-visibility">
                                        Chế độ phòng
                                    </label>

                                    <select
                                        id="rl-edit-visibility"
                                        value={editVisibility}
                                        onChange={event =>
                                            setEditVisibility(event.target.value)
                                        }
                                    >
                                        <option value="PUBLIC">
                                            Công khai
                                        </option>

                                        <option value="PRIVATE">
                                            Riêng tư
                                        </option>
                                    </select>
                                </div>

                                <div className="rl-form-field">
                                    <label htmlFor="rl-edit-time">
                                        Thời gian mỗi bên
                                    </label>

                                    <select
                                        id="rl-edit-time"
                                        value={editTimeLimit}
                                        onChange={event =>
                                            setEditTimeLimit(event.target.value)
                                        }
                                    >
                                        <option value="300">5 phút</option>
                                        <option value="600">10 phút</option>
                                        <option value="900">15 phút</option>
                                    </select>
                                </div>
                            </div>

                            <div className="rl-form-field">
                                <label htmlFor="rl-edit-increment">
                                    Thời gian cộng thêm mỗi nước
                                </label>

                                <select
                                    id="rl-edit-increment"
                                    value={editIncrement}
                                    onChange={event =>
                                        setEditIncrement(event.target.value)
                                    }
                                >
                                    <option value="0">0 giây</option>
                                    <option value="3">3 giây</option>
                                    <option value="5">5 giây</option>
                                    <option value="10">10 giây</option>
                                </select>
                            </div>

                            <div className="rl-password-setting">
                                <label className="rl-checkbox-label">
                                    <input
                                        type="checkbox"
                                        checked={changePassword}
                                        onChange={event =>
                                            setChangePassword(
                                                event.target.checked
                                            )
                                        }
                                    />

                                    <span>
                                        Thay đổi hoặc xóa mật khẩu phòng
                                    </span>
                                </label>

                                {changePassword && (
                                    <div className="rl-form-field rl-password-field">
                                        <label htmlFor="rl-edit-password">
                                            Mật khẩu mới
                                        </label>

                                        <input
                                            id="rl-edit-password"
                                            type="password"
                                            value={newPassword}
                                            onChange={event =>
                                                setNewPassword(event.target.value)
                                            }
                                            placeholder="Nhập mật khẩu mới, để trống để xóa"
                                            maxLength={64}
                                            autoComplete="new-password"
                                        />

                                        <small>
                                            Để trống ô này nếu bạn muốn xóa
                                            mật khẩu hiện tại.
                                        </small>
                                    </div>
                                )}
                            </div>

                            <div className="rl-modal-actions">
                                <button
                                    type="button"
                                    className="rl-button rl-button--muted"
                                    onClick={() => setShowEditForm(false)}
                                    disabled={busy}
                                >
                                    Hủy
                                </button>

                                <button
                                    type="submit"
                                    className="rl-button rl-button--gold"
                                    disabled={busy}
                                >
                                    {busy
                                        ? "Đang lưu..."
                                        : "Lưu thay đổi"}
                                </button>
                            </div>
                        </form>
                    </section>
                </div>
            )}

            {/* ==================================================
                MODAL XÁC NHẬN RỜI PHÒNG
            ================================================== */}

            {showLeaveConfirm && (
                <div
                    className="rl-modal-backdrop rl-confirm-backdrop"
                    onMouseDown={event => {
                        if (
                            event.target === event.currentTarget &&
                            !busy
                        ) {
                            setShowLeaveConfirm(false);
                        }
                    }}
                >
                    <section
                        className="rl-confirm-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="rl-leave-confirm-title"
                        aria-describedby="rl-leave-confirm-description"
                    >
                        <div
                            className={`rl-confirm-icon ${
                                shouldDissolveRoomOnLeave
                                    ? "is-danger"
                                    : "is-gold"
                            }`}
                        >
                            {shouldDissolveRoomOnLeave ? "!" : "↗"}
                        </div>

                        <span className="rl-eyebrow">
                            XÁC NHẬN THAO TÁC
                        </span>

                        <h2 id="rl-leave-confirm-title">
                            {shouldDissolveRoomOnLeave
                                ? "Giải tán phòng?"
                                : isHost && hasOtherPlayers
                                    ? "Rời phòng và chuyển quyền chủ phòng?"
                                    : "Bạn muốn rời khỏi phòng?"}
                        </h2>

                        <p id="rl-leave-confirm-description">
                            {shouldDissolveRoomOnLeave
                                ? "Bạn là người chơi duy nhất trong phòng. Xác nhận thao tác này sẽ đóng phòng và kết thúc phòng chờ."
                                : isHost && hasOtherPlayers
                                    ? `Bạn sẽ rời khỏi phòng. Quyền chủ phòng sẽ được chuyển cho ${
                                        otherMembers[0]?.username ||
                                        "người chơi còn lại"
                                    } để họ tiếp tục quản lý phòng.`
                                    : currentRoom.roomStatus === "PLAYING"
                                        ? "Bạn đang rời màn hình phòng. Nếu trận đấu đã bắt đầu, hệ thống có thể giữ bạn lại với tư cách người chơi theo quy tắc của trận đấu."
                                        : "Bạn sẽ rời khỏi phòng và được đưa về danh sách phòng chơi."}
                        </p>

                        {shouldDissolveRoomOnLeave && (
                            <div className="rl-confirm-warning">
                                Phòng sẽ không còn xuất hiện trong danh sách phòng chơi.
                            </div>
                        )}

                        <div className="rl-confirm-actions">
                            <button
                                type="button"
                                className="rl-button rl-button--muted"
                                onClick={() => setShowLeaveConfirm(false)}
                                disabled={busy}
                            >
                                Ở lại phòng
                            </button>

                            <button
                                type="button"
                                className={`rl-button ${
                                    shouldDissolveRoomOnLeave
                                        ? "rl-button--danger-solid"
                                        : "rl-button--gold"
                                }`}
                                onClick={handleConfirmLeave}
                                disabled={busy}
                            >
                                {busy
                                    ? "Đang xử lý..."
                                    : shouldDissolveRoomOnLeave
                                        ? "Giải tán phòng"
                                        : "Xác nhận rời phòng"}
                            </button>
                        </div>
                    </section>
                </div>
            )}
        </main>
    );
}

export default RoomLobbyPage;
