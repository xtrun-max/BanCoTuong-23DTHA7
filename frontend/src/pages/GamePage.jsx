import { Link, useParams } from "react-router";

import ChessBoard from "../components/ChessBoard";
import OnlineChessBoard from "../components/OnlineChessBoard";
import RoomChat from "../components/chat/RoomChat";
import RoomVideoChat from "../components/chat/RoomVideoChat";

function GamePage({ spectate = false }) {
    const { mode, roomCode } = useParams();

    const isComputer = mode === "computer";
    const isOnline = Boolean(roomCode);

    return (
        <main className="route-page game-page">
            <section className="game-page-heading">
                <div className="game-heading-top">
                    <Link to="/rooms" className="game-back-link">
                        ← Trở về danh sách phòng
                    </Link>

                    <span
                        className={
                            isComputer
                                ? "game-mode-badge game-mode-computer"
                                : "game-mode-badge game-mode-online"
                        }
                    >
                        {isComputer
                            ? "♟ CHẾ ĐỘ LUYỆN TẬP"
                            : spectate
                                ? "👁 CHẾ ĐỘ XEM TRỰC TIẾP"
                                : "⚔ CHẾ ĐỘ TRỰC TUYẾN"}
                    </span>
                </div>

                <div className="game-heading-content">
                    <span className="section-label">
                        KỲ ĐẠO TRANH HÙNG
                    </span>

                    <h1>
                        {isComputer
                            ? "Chơi cờ với máy"
                            : spectate
                                ? "Xem trực tiếp trận đấu"
                                : "Trận đấu cờ tướng"}
                    </h1>

                    <p>
                        {isComputer
                            ? "Rèn luyện chiến thuật với máy tính."
                            : `Phòng đấu: ${roomCode || "Chưa xác định"}`}
                    </p>
                </div>
            </section>

            <section className="game-main-content">
                {isOnline ? (
                    <div className="game-online-layout">
                        <OnlineChessBoard
                            roomCode={roomCode}
                            spectate={spectate}
                        />

                        {!spectate && (
                            <aside className="game-online-sidebar">
                                <RoomVideoChat roomCode={roomCode} />

                                <RoomChat roomCode={roomCode} />
                            </aside>
                        )}
                    </div>
                ) : (
                    <ChessBoard isComputer={isComputer} />
                )}
            </section>
        </main>
    );
}

export default GamePage;
