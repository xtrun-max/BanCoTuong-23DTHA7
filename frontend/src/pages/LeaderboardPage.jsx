import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useAuth } from "../contexts/AuthContext";
import { getLeaderboard } from "../services/leaderboardService";
import "./NewFeatures.css";

function LeaderboardPage() {
    const { user } = useAuth();
    const [entries, setEntries] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        setLoading(true);
        getLeaderboard(50)
            .then(data => {
                if (!active) return;
                setEntries(Array.isArray(data) ? data : []);
                setError("");
            })
            .catch(err => {
                if (!active) return;
                setError(err.message || "Không thể tải bảng xếp hạng.");
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, []);

    return (
        <main className="route-page feature-page">
            <header className="feature-header">
                <div>
                    <span className="section-label">KỲ ĐẠO TRANH HÙNG</span>
                    <h1>Bảng xếp hạng ELO</h1>
                    <p>Top kỳ thủ có điểm ELO cao nhất hệ thống.</p>
                </div>
                <Link to="/rooms" className="feature-btn">
                    ← Phòng chơi
                </Link>
            </header>

            <section className="feature-card">
                {loading ? (
                    <p>Đang tải bảng xếp hạng...</p>
                ) : error ? (
                    <p className="room-feedback">{error}</p>
                ) : entries.length === 0 ? (
                    <p>Chưa có dữ liệu xếp hạng.</p>
                ) : (
                    <div className="feature-table-wrap">
                        <table className="feature-table">
                            <thead>
                                <tr>
                                    <th>Hạng</th>
                                    <th>Kỳ thủ</th>
                                    <th>ELO</th>
                                    <th>Số trận</th>
                                    <th>Thắng</th>
                                    <th>Hòa</th>
                                    <th>Thua</th>
                                    <th>Tỷ lệ thắng</th>
                                </tr>
                            </thead>
                            <tbody>
                                {entries.map(item => {
                                    const isMe =
                                        user?.id != null &&
                                        Number(user.id) === Number(item.userId);
                                    const rankClass =
                                        item.rank <= 3 ? `rank-${item.rank}` : "";
                                    return (
                                        <tr
                                            key={item.userId}
                                            className={isMe ? "is-me" : ""}
                                        >
                                            <td>
                                                <span className={`rank-badge ${rankClass}`}>
                                                    {item.rank}
                                                </span>
                                            </td>
                                            <td>
                                                <strong>
                                                    {item.displayName || item.username}
                                                </strong>{" "}
                                                <small style={{ opacity: 0.7 }}>
                                                    @{item.username}
                                                </small>
                                                {isMe && (
                                                    <span
                                                        className="result-badge draw"
                                                        style={{ marginLeft: 8 }}
                                                    >
                                                        Bạn
                                                    </span>
                                                )}
                                            </td>
                                            <td>
                                                <span className="elo-pill">
                                                    {item.eloRating}
                                                </span>
                                            </td>
                                            <td>{item.gamesPlayed}</td>
                                            <td className="elo-delta-pos">{item.wins}</td>
                                            <td>{item.draws}</td>
                                            <td className="elo-delta-neg">{item.losses}</td>
                                            <td>{item.winRate}%</td>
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

export default LeaderboardPage;
