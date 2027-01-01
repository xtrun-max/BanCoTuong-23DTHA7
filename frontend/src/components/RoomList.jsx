import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "../contexts/AuthContext";
import { useRoomRealtime } from "../hooks/useRoomRealtime";
import {
    getPublicRooms,
    getLiveRooms,
    getRoom,
    joinRoom,
    createRoom
} from "../services/roomService";
import {
    joinMatchmaking,
    leaveMatchmaking,
    getMatchmakingStatus
} from "../services/matchmakingService";
import RoomCard from "./RoomCard";
import "./RoomUI.css";
import "./CreateRoomModal.css";
import "../pages/NewFeatures.css";

function mapRoom(room) {
    const seconds = Number(room.timeLimitSeconds) || 600;
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    const increment = Number(room.incrementSeconds) || 0;

    let timeControl = remainingSeconds > 0
        ? `${minutes} phút ${remainingSeconds} giây`
        : `${minutes} phút`;

    if (increment > 0) {
        timeControl += ` + ${increment}s`;
    }

    return {
        ...room,
        name: room.roomName,
        host: room.creatorUsername,
        isPrivate: room.visibility === "PRIVATE",
        hasPassword: Boolean(room.hasPassword),
        timeControl
    };
}

function RoomList() {
    const [rooms, setRooms] = useState([]);
    const [liveRooms, setLiveRooms] = useState([]);
    const [activeTab, setActiveTab] = useState("waiting");
    const [loading, setLoading] = useState(true);

    // Trạng thái ghép trận nhanh
    const [mmTimeLimit, setMmTimeLimit] = useState(600);
    const [mmSearching, setMmSearching] = useState(false);
    const [mmWaitingSeconds, setMmWaitingSeconds] = useState(0);
    const [mmError, setMmError] = useState("");
    const [searchTerm, setSearchTerm] = useState("");
    const [message, setMessage] = useState("");
    const [loadError, setLoadError] = useState("");

    const [showCreateForm, setShowCreateForm] = useState(false);
    const [creating, setCreating] = useState(false);
    const [roomName, setRoomName] = useState("");
    const [visibility, setVisibility] = useState("PUBLIC");
    const [timeLimit, setTimeLimit] = useState("600");
    const [increment, setIncrement] = useState("0");
    const [createPassword, setCreatePassword] = useState("");
    const [showCreatePassword, setShowCreatePassword] = useState(false);

    const [roomCodeQuery, setRoomCodeQuery] = useState("");
    const [searchingCode, setSearchingCode] = useState(false);

    const [selectedRoom, setSelectedRoom] = useState(null);
    const [joinPassword, setJoinPassword] = useState("");
    const [joining, setJoining] = useState(false);

    const navigate = useNavigate();
    const { user } = useAuth();

    // Khi modal mở: khóa cuộn trang nền và cho phép đóng bằng phím Escape.
    useEffect(() => {
        if (!showCreateForm) return undefined;

        const previousOverflow = document.body.style.overflow;

        const handleEscape = event => {
            if (event.key === "Escape" && !creating) {
                setShowCreateForm(false);
                setMessage("");
                setShowCreatePassword(false);
            }
        };

        document.body.style.overflow = "hidden";
        window.addEventListener("keydown", handleEscape);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("keydown", handleEscape);
        };
    }, [showCreateForm, creating]);

    const openCreateForm = () => {
        setMessage("");
        setShowCreatePassword(false);
        setShowCreateForm(true);
    };

    const closeCreateForm = () => {
        if (creating) return;

        setShowCreateForm(false);
        setMessage("");
        setShowCreatePassword(false);
    };

    // Tải danh sách phòng công khai
    const loadRooms = useCallback(async () => {
        try {
            setLoading(true);
            setLoadError("");

            const data = await getPublicRooms();
            const roomList = Array.isArray(data)
                ? data
                : data?.rooms ?? data?.content ?? data?.data ?? [];

            if (!Array.isArray(roomList)) {
                throw new Error("Dữ liệu danh sách phòng không hợp lệ.");
            }

            setRooms(
                roomList
                    .filter(room =>
                        room.roomStatus === "WAITING" &&
                        room.visibility === "PUBLIC"
                    )
                    .map(mapRoom)
            );
        } catch (error) {
            setLoadError(
                error.message || "Không thể tải danh sách phòng."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadRooms();
    }, [loadRooms]);

    // Tìm kiếm trong danh sách phòng công khai
    const filteredRooms = useMemo(() => {
        const keyword = searchTerm.trim().toLowerCase();

        if (!keyword) return rooms;

        return rooms.filter(room =>
            String(room.name ?? "").toLowerCase().includes(keyword) ||
            String(room.host ?? "").toLowerCase().includes(keyword) ||
            String(room.roomCode ?? "").toLowerCase().includes(keyword)
        );
    }, [rooms, searchTerm]);

    // Kiểm tra người hiện tại có phải chủ phòng không
    const isRoomOwner = room =>
        user?.username?.toLowerCase() ===
        room.host?.toLowerCase();

    // Thực hiện tham gia phòng
    const performJoin = async (room, password = null) => {
        try {
            setJoining(true);
            setMessage("");

            if (room.roomStatus !== "WAITING") {
                throw new Error("Phòng không còn nhận người chơi.");
            }

            if (Number(room.currentPlayers) >= Number(room.maxPlayers)) {
                throw new Error("Phòng đã đủ người chơi.");
            }

            await joinRoom(room.roomCode, password);

            navigate(`/rooms/${room.roomCode}`);
        } catch (error) {
            setMessage(error.message || "Không thể tham gia phòng.");
        } finally {
            setJoining(false);
        }
    };

    // Xử lý khi chọn một phòng trong danh sách
    const handleJoinRoom = room => {
        if (isRoomOwner(room)) {
            navigate(`/rooms/${room.roomCode}`);
            return;
        }

        if (room.hasPassword) {
            setSelectedRoom(room);
            setJoinPassword("");
            setMessage("");
            return;
        }

        performJoin(room);
    };

    // Tìm phòng bằng mã phòng
    const handleSearchByCode = async event => {
        event.preventDefault();

        const code = roomCodeQuery.trim().toUpperCase();

        if (!code) {
            setMessage("Vui lòng nhập mã phòng.");
            return;
        }

        try {
            setSearchingCode(true);
            setMessage("");

            const data = await getRoom(code);
            const room = mapRoom(data);

            if (isRoomOwner(room)) {
                navigate(`/rooms/${room.roomCode}`);
                return;
            }

            if (room.roomStatus !== "WAITING") {
                throw new Error("Phòng không còn nhận người chơi.");
            }

            if (Number(room.currentPlayers) >= Number(room.maxPlayers)) {
                throw new Error("Phòng đã đủ người chơi.");
            }

            if (room.hasPassword) {
                setSelectedRoom(room);
                setJoinPassword("");
                return;
            }

            await performJoin(room);
        } catch (error) {
            setMessage(error.message || "Không tìm thấy phòng.");
        } finally {
            setSearchingCode(false);
        }
    };

    // Xác nhận tham gia phòng có mật khẩu
    const handleConfirmJoin = event => {
        event.preventDefault();

        if (!selectedRoom) return;

        performJoin(selectedRoom, joinPassword);
    };

    // Tạo phòng mới
    const handleCreateRoom = async event => {
        event.preventDefault();

        if (!roomName.trim()) {
            setMessage("Vui lòng nhập tên phòng.");
            return;
        }

        if (createPassword && createPassword.length < 4) {
            setMessage("Mật khẩu phòng phải có ít nhất 4 ký tự.");
            return;
        }

        try {
            setCreating(true);
            setMessage("");

            const result = await createRoom({
                roomName: roomName.trim(),
                visibility,
                timeLimitSeconds: Number(timeLimit),
                incrementSeconds: Number(increment),
                password: createPassword
            });

            const room = result?.room ?? result?.data ?? result;
            const roomCode = room?.roomCode;

            if (!roomCode) {
                throw new Error(
                    "Tạo phòng thành công nhưng không nhận được mã phòng."
                );
            }

            setShowCreateForm(false);
            navigate(`/rooms/${roomCode}`);
        } catch (error) {
            setMessage(error.message || "Không thể tạo phòng.");
        } finally {
            setCreating(false);
        }
    };

    const handleClearSearch = () => {
        setSearchTerm("");
        setMessage("");
    };

    // Tải danh sách phòng đang thi đấu (xem trực tiếp)
    const loadLiveRooms = useCallback(async () => {
        try {
            const data = await getLiveRooms();
            setLiveRooms(Array.isArray(data) ? data.map(mapRoom) : []);
        } catch {
            setLiveRooms([]);
        }
    }, []);

    useEffect(() => {
        if (activeTab === "live") {
            loadLiveRooms();
        }
    }, [activeTab, loadLiveRooms]);

    // Nhận thông báo tìm thấy trận ghép nhanh qua WebSocket
    const handleMatchFound = useCallback(
        payload => {
            if (payload?.eventType === "MATCH_FOUND" && payload?.roomCode) {
                setMmSearching(false);
                navigate(`/game/online/${payload.roomCode}`);
            }
        },
        [navigate]
    );

    useRoomRealtime(
        "/user/queue/matchmaking",
        handleMatchFound,
        Boolean(user) && mmSearching
    );

    // Đếm thời gian chờ + fallback poll trạng thái ghép trận
    useEffect(() => {
        if (!mmSearching) return undefined;

        const secTimer = window.setInterval(() => {
            setMmWaitingSeconds(s => s + 1);
        }, 1000);

        const pollTimer = window.setInterval(async () => {
            try {
                const st = await getMatchmakingStatus();
                if (st?.status === "MATCHED" && st?.roomCode) {
                    setMmSearching(false);
                    navigate(`/game/online/${st.roomCode}`);
                } else if (st?.status === "IDLE") {
                    setMmSearching(false);
                }
            } catch {
                // ignore transient error
            }
        }, 3000);

        return () => {
            window.clearInterval(secTimer);
            window.clearInterval(pollTimer);
        };
    }, [mmSearching, navigate]);

    const handleStartMatchmaking = async () => {
        try {
            setMmError("");
            setMmWaitingSeconds(0);
            const res = await joinMatchmaking(Number(mmTimeLimit), 0);
            if (res?.status === "MATCHED" && res?.roomCode) {
                navigate(`/game/online/${res.roomCode}`);
                return;
            }
            setMmSearching(true);
        } catch (err) {
            setMmError(err.message || "Không thể tham gia ghép trận nhanh.");
        }
    };

    const handleCancelMatchmaking = async () => {
        try {
            await leaveMatchmaking();
        } catch {
            // ignore
        } finally {
            setMmSearching(false);
            setMmWaitingSeconds(0);
        }
    };

    return (
        <section className="rooms-section" id="rooms">

            {/* GHÉP TRẬN NHANH */}
            {user && (
                <div className="matchmaking-card">
                    <div className="matchmaking-info">
                        <h3>⚡ Ghép trận nhanh theo ELO</h3>
                        <p>
                            {mmSearching
                                ? `Đang tìm đối thủ phù hợp... (${mmWaitingSeconds}s)`
                                : `Tự động tìm đối thủ gần mức ELO (${user.eloRating ?? 1200}) và vào trận ngay.`}
                        </p>
                        {mmError && (
                            <small style={{ color: "#ff8c95" }}>{mmError}</small>
                        )}
                    </div>

                    <div className="matchmaking-controls">
                        <select
                            className="matchmaking-select"
                            value={mmTimeLimit}
                            disabled={mmSearching}
                            onChange={e => setMmTimeLimit(Number(e.target.value))}
                            aria-label="Chọn thời gian ghép trận"
                        >
                            <option value={300}>5 phút (Chớp)</option>
                            <option value={600}>10 phút (Nhanh)</option>
                            <option value={900}>15 phút (Tiêu chuẩn)</option>
                        </select>

                        {mmSearching ? (
                            <button
                                type="button"
                                className="feature-btn danger"
                                onClick={handleCancelMatchmaking}
                            >
                                Hủy tìm trận
                            </button>
                        ) : (
                            <button
                                type="button"
                                className="feature-btn primary"
                                onClick={handleStartMatchmaking}
                            >
                                ⚔ Tìm đối thủ ngay
                            </button>
                        )}
                    </div>
                </div>
            )}

            {/* CHUYỂN TAB PHÒNG CHỜ / XEM TRỰC TIẾP */}
            <div className="rooms-tabs">
                <button
                    type="button"
                    className={`rooms-tab-btn ${activeTab === "waiting" ? "active" : ""}`}
                    onClick={() => setActiveTab("waiting")}
                >
                    Phòng đang chờ ({rooms.length})
                </button>
                <button
                    type="button"
                    className={`rooms-tab-btn ${activeTab === "live" ? "active" : ""}`}
                    onClick={() => setActiveTab("live")}
                >
                    👁 Đang thi đấu ({liveRooms.length})
                </button>
            </div>

            <div className="rooms-list-heading">
                <div>
                    <span className="section-label">
                        ONLINE LOBBY
                    </span>

                    <h2>Danh sách phòng chơi</h2>

                    <p className="rooms-list-description">
                        Tìm phòng, mời bạn bè hoặc tạo phòng mới.
                    </p>
                </div>

                <span className="room-count">
                    {loading ? "Đang tải..." : `${rooms.length} phòng`}
                </span>
            </div>

            {/* Tìm phòng bằng mã */}
            <form
                className="rooms-toolbar"
                onSubmit={handleSearchByCode}
            >
                <input
                    className="room-search"
                    type="text"
                    placeholder="Nhập mã phòng để tìm và tham gia..."
                    value={roomCodeQuery}
                    onChange={event =>
                        setRoomCodeQuery(event.target.value.toUpperCase())
                    }
                    maxLength={20}
                />

                <button
                    type="submit"
                    className="btn btn-secondary"
                    disabled={searchingCode}
                >
                    {searchingCode ? "Đang tìm..." : "Tìm phòng"}
                </button>

                <button
                    type="button"
                    className="btn btn-primary"
                    onClick={openCreateForm}
                >
                    + Tạo phòng
                </button>
            </form>

            {/* Form nhập mật khẩu khi tham gia */}
            {selectedRoom && (
                <form
                    className="create-room-form"
                    onSubmit={handleConfirmJoin}
                >
                    <h3>Tham gia phòng</h3>

                    <p>
                        Phòng <strong>{selectedRoom.roomCode}</strong>
                        {" - "}
                        {selectedRoom.roomName}
                    </p>

                    <div className="create-room-field">
                        <label htmlFor="join-room-password">
                            Mật khẩu phòng
                        </label>

                        <input
                            id="join-room-password"
                            type="password"
                            value={joinPassword}
                            onChange={event =>
                                setJoinPassword(event.target.value)
                            }
                            placeholder="Nhập mật khẩu"
                            autoComplete="current-password"
                            required
                        />
                    </div>

                    <div className="rooms-form-actions">
                        <button
                            type="submit"
                            className="btn btn-primary"
                            disabled={joining}
                        >
                            {joining ? "Đang tham gia..." : "Xác nhận"}
                        </button>

                        <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() => {
                                setSelectedRoom(null);
                                setJoinPassword("");
                            }}
                        >
                            Hủy
                        </button>
                    </div>
                </form>
            )}

            {/* Modal tạo phòng nổi giữa màn hình */}
            {showCreateForm && (
                <div
                    className="create-room-modal-overlay"
                    onMouseDown={event => {
                        if (event.target === event.currentTarget) {
                            closeCreateForm();
                        }
                    }}
                >
                    <section
                        className="create-room-modal-dialog"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="create-room-modal-title"
                        aria-describedby="create-room-modal-description"
                    >
                        <header className="create-room-modal-header">
                            <div className="create-room-modal-heading">
                                <div
                                    className="create-room-modal-mark"
                                    aria-hidden="true"
                                >
                                    ♟
                                </div>

                                <div>
                                    <span className="create-room-modal-eyebrow">
                                        NEW MATCH ROOM
                                    </span>
                                    <h3 id="create-room-modal-title">
                                        Tạo phòng chơi mới
                                    </h3>
                                    <p id="create-room-modal-description">
                                        Thiết lập phòng và thời gian cho ván cờ của bạn.
                                    </p>
                                </div>
                            </div>

                            <button
                                type="button"
                                className="create-room-modal-close"
                                onClick={closeCreateForm}
                                disabled={creating}
                                aria-label="Đóng cửa sổ tạo phòng"
                            >
                                ×
                            </button>
                        </header>

                        <form
                            className="create-room-modal-form"
                            onSubmit={handleCreateRoom}
                        >
                            <div className="create-room-modal-field">
                                <label htmlFor="new-room-name">
                                    Tên phòng
                                </label>
                                <input
                                    id="new-room-name"
                                    type="text"
                                    value={roomName}
                                    onChange={event =>
                                        setRoomName(event.target.value)
                                    }
                                    placeholder="Ví dụ: Phòng giao lưu cờ tướng"
                                    maxLength={100}
                                    autoFocus
                                    required
                                />
                            </div>

                            <div className="create-room-modal-field">
                                <label htmlFor="room-visibility">
                                    Loại phòng
                                </label>
                                <select
                                    id="room-visibility"
                                    value={visibility}
                                    onChange={event =>
                                        setVisibility(event.target.value)
                                    }
                                >
                                    <option value="PUBLIC">Công khai</option>
                                    <option value="PRIVATE">Riêng tư</option>
                                </select>
                                <span className="create-room-modal-hint">
                                    {visibility === "PUBLIC"
                                        ? "Phòng công khai xuất hiện trong danh sách phòng chơi."
                                        : "Phòng riêng tư không xuất hiện trong danh sách công khai; bạn có thể chia sẻ mã phòng cho bạn bè."}
                                </span>
                            </div>

                            <div className="create-room-modal-field">
                                <label htmlFor="create-room-password">
                                    Mật khẩu phòng (không bắt buộc)
                                </label>

                                <div className="create-room-modal-password">
                                    <input
                                        id="create-room-password"
                                        type={showCreatePassword ? "text" : "password"}
                                        value={createPassword}
                                        onChange={event =>
                                            setCreatePassword(event.target.value)
                                        }
                                        placeholder="Để trống nếu không cần mật khẩu"
                                        maxLength={64}
                                        autoComplete="new-password"
                                    />
                                    <button
                                        type="button"
                                        className="create-room-modal-password-toggle"
                                        onClick={() =>
                                            setShowCreatePassword(current => !current)
                                        }
                                        aria-label={
                                            showCreatePassword
                                                ? "Ẩn mật khẩu phòng"
                                                : "Hiện mật khẩu phòng"
                                        }
                                        aria-pressed={showCreatePassword}
                                    >
                                        {showCreatePassword ? "Ẩn" : "Hiện"}
                                    </button>
                                </div>

                                <span className="create-room-modal-hint">
                                    Nếu nhập mật khẩu, người chơi khác cần có mật khẩu để tham gia phòng.
                                </span>
                            </div>

                            <div className="create-room-modal-grid">
                                <div className="create-room-modal-field">
                                    <label htmlFor="room-time-limit">
                                        Thời gian mỗi bên
                                    </label>
                                    <select
                                        id="room-time-limit"
                                        value={timeLimit}
                                        onChange={event =>
                                            setTimeLimit(event.target.value)
                                        }
                                    >
                                        <option value="300">5 phút</option>
                                        <option value="600">10 phút</option>
                                        <option value="900">15 phút</option>
                                    </select>
                                </div>

                                <div className="create-room-modal-field">
                                    <label htmlFor="room-increment">
                                        Thời gian cộng thêm mỗi nước
                                    </label>
                                    <select
                                        id="room-increment"
                                        value={increment}
                                        onChange={event =>
                                            setIncrement(event.target.value)
                                        }
                                    >
                                        <option value="0">Không cộng thêm</option>
                                        <option value="3">3 giây</option>
                                        <option value="5">5 giây</option>
                                        <option value="10">10 giây</option>
                                    </select>
                                </div>
                            </div>

                            {message && (
                                <p className="create-room-modal-error" role="alert">
                                    {message}
                                </p>
                            )}

                            <div className="create-room-modal-actions">
                                <button
                                    type="button"
                                    className="btn btn-secondary"
                                    onClick={closeCreateForm}
                                    disabled={creating}
                                >
                                    Hủy
                                </button>

                                <button
                                    type="submit"
                                    className="btn btn-primary create-room-modal-submit"
                                    disabled={creating}
                                >
                                    {creating ? "Đang tạo phòng..." : "Tạo phòng ngay"}
                                </button>
                            </div>
                        </form>
                    </section>
                </div>
            )}

            {loadError && (
                <p className="room-feedback" role="alert">
                    {loadError}
                </p>
            )}

            {message && !showCreateForm && (
                <p className="room-feedback" role="alert">
                    {message}
                </p>
            )}

            {/* Tìm kiếm trong danh sách công khai */}
            <div className="room-search-wrapper">
                <input
                    className="room-search"
                    type="search"
                    placeholder="Lọc theo tên phòng, chủ phòng hoặc mã phòng..."
                    value={searchTerm}
                    onChange={event => {
                        setSearchTerm(event.target.value);
                        setMessage("");
                    }}
                />

                {searchTerm && (
                    <button
                        type="button"
                        className="room-search-clear"
                        onClick={handleClearSearch}
                        aria-label="Xóa tìm kiếm"
                    >
                        ×
                    </button>
                )}
            </div>

            {!loading && (
                <p className="rooms-result-summary" aria-live="polite">
                    {searchTerm.trim()
                        ? `Tìm thấy ${filteredRooms.length} / ${rooms.length} phòng`
                        : `Đang hiển thị ${rooms.length} phòng chơi`}
                </p>
            )}

            {activeTab === "live" ? (
                liveRooms.length === 0 ? (
                    <div className="rooms-empty-state">
                        <div className="rooms-empty-icon">👁</div>
                        <h3>Chưa có trận đấu công khai nào đang diễn ra</h3>
                        <p>Hãy quay lại sau hoặc bấm tải lại để xem các trận đấu trực tiếp.</p>
                        <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={loadLiveRooms}
                        >
                            Tải lại danh sách
                        </button>
                    </div>
                ) : (
                    <div className="room-grid">
                        {liveRooms.map(room => (
                            <div key={room.id} className="feature-card" style={{ marginBottom: 0 }}>
                                <h3 style={{ marginTop: 0, color: "#f6d57a" }}>{room.name}</h3>
                                <p style={{ margin: "6px 0", opacity: 0.85 }}>
                                    Mã phòng: <strong>{room.roomCode}</strong> · {room.timeControl}
                                </p>
                                <p style={{ margin: "6px 0 14px", opacity: 0.75 }}>
                                    Chủ phòng: {room.host} · Đang thi đấu
                                </p>
                                <button
                                    type="button"
                                    className="feature-btn primary"
                                    onClick={() => navigate(`/game/spectate/${room.roomCode}`)}
                                >
                                    👁 Xem trực tiếp
                                </button>
                            </div>
                        ))}
                    </div>
                )
            ) : loading ? (
                <p className="room-message" role="status">
                    Đang tải danh sách phòng chơi...
                </p>
            ) : filteredRooms.length === 0 ? (
                <div className="rooms-empty-state">
                    <div className="rooms-empty-icon">♟</div>

                    <h3>
                        {loadError
                            ? "Không thể hiển thị phòng chơi"
                            : "Không tìm thấy phòng chơi"}
                    </h3>

                    <p>
                        {loadError
                            ? "Kiểm tra kết nối Backend và trạng thái đăng nhập."
                            : "Hiện chưa có phòng công khai nào đang chờ người chơi."}
                    </p>

                    <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={loadRooms}
                    >
                        Tải lại danh sách
                    </button>
                </div>
            ) : (
                <div className="room-grid">
                    {filteredRooms.map(room => (
                        <RoomCard
                            key={room.id}
                            room={room}
                            onJoin={handleJoinRoom}
                        />
                    ))}
                </div>
            )}
        </section>
    );
}

export default RoomList;