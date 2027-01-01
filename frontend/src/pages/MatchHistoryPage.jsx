import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router";
import { useAuth } from "../contexts/AuthContext";
import { getMyMatchHistory } from "../services/matchService";
import "./NewFeatures.css";

const END_REASON_LABELS = {
    CHECKMATE: "Chiếu bí",
    NO_LEGAL_MOVE: "Hết nước đi",
    TIMEOUT: "Hết thời gian",
    RESIGNATION: "Đầu hàng",
    DRAW_AGREEMENT: "Thỏa thuận hòa",
    DISCONNECT: "Mất kết nối",
    REPETITION: "Lặp thế cờ 3 lần",
    PERPETUAL_CHECK: "Phạm luật chiếu dai",
    MOVE_LIMIT: "60 nước không ăn quân",
    ABORTED: "Đã hủy trận"
};

function formatDate(val) {
    if (!val) return "-";
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? "-" : d.toLocaleString("vi-VN");
}

function MatchHistoryPage() {
    const { user, isLoggedIn, isCheckingAuth } = useAuth();
    const [matches, setMatches] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!isLoggedIn) return;
        let active = true;
        setLoading(true);
        getMyMatchHistory(50)
            .then(data => {
                if (!active) return;
                setMatches(Array.isArray(data) ? data : []);
                setError("");
            })
            .catch(err => {
                if (!active) return;
                setError(err.message || "Không thể tải lịch sử trận đấu.");
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [isLoggedIn]);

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
                    <h1>Lịch sử trận đấu</h1>
                    <p>Xem lại kết quả, biến động ELO và phát lại từng nước đi.</p>
                </div>
                <div style={{ display: "flex", gap: 10 }}>
                    <Link to="/leaderboard" className="feature-btn">
                        Bảng xếp hạng
                    </Link>
                    <Link to="/rooms" className="feature-btn">
                        Phòng chơi
                    </Link>
                </div>
            </header>

            <section className="feature-card">
                {loading ? (
                    <p>Đang tải lịch sử trận đấu...</p>
                ) : error ? (
                    <p className="room-feedback">{error}</p>
                ) : matches.length === 0 ? (
                    <p>Bạn chưa có trận đấu nào.</p>
                ) : (
                    <div className="feature-table-wrap">
                        <table className="feature-table">
                            <thead>
                                <tr>
                                    <th>Thời gian</th>
                                    <th>Đối thủ</th>
                                    <th>Quân của bạn</th>
                                    <th>Kết quả</th>
                                    <th>Lý do</th>
                                    <th>ELO</th>
                                    <th>Số nước</th>
                                    <th></th>
                                </tr>
                            </thead>
                            <tbody>
                                {matches.map(m => {
                                    const isRed = Number(user?.id) === Number(m.redUserId);
                                    const opponentName = isRed
                                        ? m.blackDisplayName || m.blackUsername
                                        : m.redDisplayName || m.redUsername;
                                    const eloChange = isRed
                                        ? m.redRatingChange
                                        : m.blackRatingChange;

                                    let resultText = "Đang chơi";
                                    let resultClass = "aborted";
                                    if (m.matchStatus === "DRAW") {
                                        resultText = "Hòa";
                                        resultClass = "draw";
                                    } else if (m.matchStatus === "ABORTED") {
                                        resultText = "Đã hủy";
                                        resultClass = "aborted";
                                    } else if (
                                        (m.matchStatus === "RED_WON" && isRed) ||
                                        (m.matchStatus === "BLACK_WON" && !isRed)
                                    ) {
                                        resultText = "Thắng";
                                        resultClass = "win";
                                    } else if (
                                        m.matchStatus === "RED_WON" ||
                                        m.matchStatus === "BLACK_WON"
                                    ) {
                                        resultText = "Thua";
                                        resultClass = "loss";
                                    }

                                    return (
                                        <tr key={m.id}>
                                            <td>{formatDate(m.startedAt)}</td>
                                            <td>
                                                <strong>{opponentName}</strong>
                                            </td>
                                            <td>{isRed ? "Đỏ (Đi trước)" : "Đen"}</td>
                                            <td>
                                                <span className={`result-badge ${resultClass}`}>
                                                    {resultText}
                                                </span>
                                            </td>
                                            <td>
                                                {END_REASON_LABELS[m.endReason] ||
                                                    m.endReason ||
                                                    "-"}
                                            </td>
                                            <td>
                                                {eloChange == null ? (
                                                    <span className="elo-delta-zero">-</span>
                                                ) : eloChange > 0 ? (
                                                    <span className="elo-delta-pos">
                                                        +{eloChange}
                                                    </span>
                                                ) : eloChange < 0 ? (
                                                    <span className="elo-delta-neg">
                                                        {eloChange}
                                                    </span>
                                                ) : (
                                                    <span className="elo-delta-zero">0</span>
                                                )}
                                            </td>
                                            <td>{m.moveCount ?? 0}</td>
                                            <td>
                                                <Link
                                                    to={`/replay/${m.id}`}
                                                    className="feature-btn"
                                                >
                                                    Xem lại
                                                </Link>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </main>
    );
}

export default MatchHistoryPage;
