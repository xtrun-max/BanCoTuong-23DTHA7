function RoomCard({ room, onJoin }) {
    const currentPlayers = Math.max(
        0,
        Number(room.currentPlayers) || 0
    );

    const maxPlayers = Math.max(
        1,
        Number(room.maxPlayers) || 2
    );

    const isFull = currentPlayers >= maxPlayers;

    const capacityPercent = Math.min(
        (currentPlayers / maxPlayers) * 100,
        100
    );

    const availableSlots = Math.max(
        maxPlayers - currentPlayers,
        0
    );

    return (
        <article className="room-card">

            <div className="room-card-heading">
                <div className="room-card-title-group">
                    <span
                        className={
                            isFull
                                ? "room-status room-status-full"
                                : "room-status room-status-waiting"
                        }
                    >
                        {isFull ? "Đã đầy" : "Đang chờ"}
                    </span>

                    <h3>{room.name}</h3>
                </div>

                <span className="room-privacy-badge">
                    {room.isPrivate ? (
                        <>
                            <span aria-hidden="true">🔒</span>
                            Riêng tư
                        </>
                    ) : (
                        <>
                            <span aria-hidden="true">🌐</span>
                            Công khai
                        </>
                    )}
                </span>
            </div>

            <p className="room-host">
                Chủ phòng: <strong>{room.host}</strong>
            </p>

            <p className="room-code">
                Mã phòng: <strong>{room.roomCode}</strong>
            </p>

            {room.hasPassword && (
                <p className="room-password-badge">
                    <span aria-hidden="true">🔑</span>
                    Có mật khẩu
                </p>
            )}

            <div className="room-meta">
                <span>
                    <span aria-hidden="true">⌛</span>
                    {" "}
                    {room.timeControl}
                </span>

                <span>
                    <span aria-hidden="true">♟</span>
                    {" "}
                    {currentPlayers}/{maxPlayers} người
                </span>
            </div>

            <div className="room-capacity">
                <div className="room-capacity-label">
                    <span>Sức chứa phòng</span>
                    <strong>{currentPlayers}/{maxPlayers}</strong>
                </div>

                <div
                    className="room-capacity-track"
                    role="progressbar"
                    aria-label="Sức chứa phòng"
                    aria-valuemin={0}
                    aria-valuemax={maxPlayers}
                    aria-valuenow={Math.min(currentPlayers, maxPlayers)}
                >
                    <div
                        className={
                            isFull
                                ? "room-capacity-fill room-capacity-full"
                                : "room-capacity-fill"
                        }
                        style={{ width: `${capacityPercent}%` }}
                    />
                </div>

                <p className="room-availability">
                    {isFull
                        ? "Phòng đã đủ người chơi"
                        : `Còn ${availableSlots} chỗ trống`}
                </p>
            </div>

            <button
                type="button"
                className="btn btn-primary room-join-button"
                disabled={isFull}
                onClick={() => onJoin(room)}
            >
                {isFull ? "Phòng đã đầy" : "Tham gia phòng"}
            </button>

        </article>
    );
}

export default RoomCard;