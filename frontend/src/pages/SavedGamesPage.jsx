import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { useAuth } from "../contexts/AuthContext";
import { deleteSavedGame, listSavedGames } from "../services/savedGameService";
import { saveGame } from "../game/gameStorage";
import "./NewFeatures.css";

function SavedGamesPage() {
    const { isLoggedIn, isCheckingAuth } = useAuth();
    const navigate = useNavigate();

    const [games, setGames] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const load = async () => {
        try {
            setLoading(true);
            const data = await listSavedGames();
            setGames(Array.isArray(data) ? data : []);
            setError("");
        } catch (err) {
            setError(err.message || "Không thể tải danh sách ván đã lưu.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (isLoggedIn) {
            load();
        }
    }, [isLoggedIn]);

    const handleResume = sg => {
        if (sg.gameMode === "ONLINE") {
            if (sg.matchId) {
                navigate(`/replay/${sg.matchId}`);
            }
            return;
        }

        const isComputer = sg.gameMode === "COMPUTER";
        saveGame(
            {
                board: sg.boardState,
                turn: String(sg.currentTurn || "RED").toLowerCase(),
                lastMove: sg.lastMove || null,
                moveHistory: Array.isArray(sg.moveHistory) ? sg.moveHistory : [],
                aiDifficulty: sg.aiDifficulty || "medium"
            },
            isComputer
        );
        navigate(isComputer ? "/game/computer" : "/game/local");
    };

    const handleDelete = async id => {
        try {
            await deleteSavedGame(id);
            setGames(prev => prev.filter(item => item.id !== id));
        } catch (err) {
            setError(err.message || "Không thể xóa ván cờ.");
        }
    };

    if (isCheckingAuth) {
        return <main className="route-page feature-page">Đang kiểm tra tài khoản...</main>;
    }
    if (!isLoggedIn) {
        return <Navigate to="/login" replace />;
    }

    return (
        <main className="route-page feature-page">
            <header className="feature-header">
                <div>
                    <span className="section-label">KỲ ĐẠO TRANH HÙNG</span>
                    <h1>Ván cờ đã lưu</h1>
                    <p>Quản lý và tiếp tục các thế cờ bạn đã lưu trên máy chủ.</p>
                </div>
                <Link to="/rooms" className="feature-btn">
                    ← Phòng chơi
                </Link>
            </header>

            <section className="feature-card">
                {loading ? (
                    <p>Đang tải danh sách ván đã lưu...</p>
                ) : error ? (
                    <p className="room-feedback">{error}</p>
                ) : games.length === 0 ? (
                    <p>Bạn chưa lưu ván cờ nào trên máy chủ.</p>
                ) : (
                    <div className="feature-table-wrap">
                        <table className="feature-table">
                            <thead>
                                <tr>
                                    <th>Tên ván lưu</th>
                                    <th>Chế độ</th>
                                    <th>Lượt hiện tại</th>
                                    <th>Cập nhật lúc</th>
                                    <th>Thao tác</th>
                                </tr>
                            </thead>
                            <tbody>
                                {games.map(sg => (
                                    <tr key={sg.id}>
                                        <td><strong>{sg.saveName}</strong></td>
                                        <td>{sg.gameMode}</td>
                                        <td>{sg.currentTurn === "RED" ? "Quân Đỏ" : "Quân Đen"}</td>
                                        <td>
                                            {sg.updatedAt
                                                ? new Date(sg.updatedAt).toLocaleString("vi-VN")
                                                : "-"}
                                        </td>
                                        <td style={{ display: "flex", gap: 8 }}>
                                            {(sg.gameMode !== "ONLINE" || sg.matchId) && (
                                                <button
                                                    type="button"
                                                    className="feature-btn primary"
                                                    onClick={() => handleResume(sg)}
                                                >
                                                    {sg.gameMode === "ONLINE" ? "Xem lại" : "Chơi tiếp"}
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                className="feature-btn danger"
                                                onClick={() => handleDelete(sg.id)}
                                            >
                                                Xóa
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </main>
    );
}

export default SavedGamesPage;
