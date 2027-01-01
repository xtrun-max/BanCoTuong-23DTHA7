
import "./PlayerInfo.css";

function PlayerInfo({
    side,
    name,
    username,
    avatarUrl,
    description,
    symbol,
    isActive = false,
    isThinking = false,
    isGameOver = false,
    clockValue = "10:00",
    clockStatusText
}) {
    const isRed = side === "red";

    let statusText = "CHỜ LƯỢT";

    if (isGameOver) {
        statusText = "VÁN CỜ KẾT THÚC";
    } else if (isThinking) {
        statusText = "ĐANG SUY NGHĨ";
    } else if (isActive) {
        statusText = "ĐANG ĐẾN LƯỢT";
    }

    let defaultClockStatus = "Tạm dừng";

    if (isGameOver) {
        defaultClockStatus = "Đã kết thúc";
    } else if (isThinking) {
        defaultClockStatus = "AI đang suy nghĩ";
    } else if (isActive) {
        defaultClockStatus = "Đang đến lượt";
    }

    const clockStatus = clockStatusText ?? defaultClockStatus;

    const playerClasses = [
        "player-info",
        `player-info-${side}`,
        isActive && !isGameOver ? "player-info-active" : "",
        isThinking ? "player-info-thinking" : "",
        isGameOver ? "player-info-finished" : ""
    ].filter(Boolean).join(" ");

    const clockClasses = [
        "player-clock",
        isActive && !isGameOver ? "player-clock-active" : "",
        isThinking ? "player-clock-thinking" : "",
        isGameOver ? "player-clock-finished" : ""
    ].filter(Boolean).join(" ");

    const displayName = name || username || "Người chơi";

    return (
        <section
            className={playerClasses}
            aria-label={`Thông tin kỳ thủ ${isRed ? "Đỏ" : "Đen"}`}
            aria-current={isActive && !isGameOver ? "true" : undefined}
        >
            <div
                className={`player-avatar player-avatar-${side}`}
                aria-hidden="true"
            >
                <span className="player-avatar-fallback">
                    {symbol}
                </span>

                {avatarUrl && (
                    <img
                        src={avatarUrl}
                        alt=""
                        className="player-avatar-image"
                        onError={event => {
                            event.currentTarget.style.display = "none";
                        }}
                    />
                )}
            </div>

            <div className="player-info-text">
                <span className="player-side-label">
                    {isRed ? "QUÂN ĐỎ" : "QUÂN ĐEN"}
                </span>

                <h3>{displayName}</h3>

                {username && (
                    <span className="player-username">
                        @{username}
                    </span>
                )}

                <p>{description}</p>

                <span
                    className={`player-turn-status ${
                        isGameOver
                            ? "player-status-finished"
                            : isThinking
                                ? "player-status-thinking"
                                : isActive
                                    ? "player-status-active"
                                    : "player-status-waiting"
                    }`}
                    aria-live="polite"
                >
                    {statusText}
                </span>
            </div>

            <div
                className={clockClasses}
                aria-label={`Đồng hồ: ${clockValue}. ${clockStatus}`}
            >
                <span>THỜI GIAN</span>
                <strong>{clockValue}</strong>
                <small>{clockStatus}</small>
            </div>
        </section>
    );
}

export default PlayerInfo;
