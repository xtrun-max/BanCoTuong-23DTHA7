import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useParams } from "react-router";
import { useAuth } from "../contexts/AuthContext";
import { createInitialBoard } from "../data/initialBoard";
import { getMatchDetail, getMatchMoves } from "../services/matchService";
import "./NewFeatures.css";

function cloneBoard(board) {
    return board.map(row => row.map(cell => (cell ? { ...cell } : null)));
}

function buildBoardAtStep(moves, stepIndex) {
    const board = cloneBoard(createInitialBoard());
    const limit = Math.min(stepIndex, moves.length);
    for (let i = 0; i < limit; i++) {
        const m = moves[i];
        const piece = board[m.fromRow]?.[m.fromCol];
        if (piece) {
            board[m.fromRow][m.fromCol] = null;
            board[m.toRow][m.toCol] = piece;
        }
    }
    return board;
}

function MatchReplayPage() {
    const { matchId } = useParams();
    const { isLoggedIn, isCheckingAuth } = useAuth();

    const [match, setMatch] = useState(null);
    const [moves, setMoves] = useState([]);
    const [step, setStep] = useState(0);
    const [autoPlay, setAutoPlay] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!isLoggedIn || !matchId) return;
        let active = true;
        setLoading(true);
        Promise.all([getMatchDetail(matchId), getMatchMoves(matchId)])
            .then(([detail, moveList]) => {
                if (!active) return;
                setMatch(detail);
                setMoves(Array.isArray(moveList) ? moveList : []);
                setStep(0);
                setError("");
            })
            .catch(err => {
                if (!active) return;
                setError(err.message || "Không thể tải dữ liệu xem lại.");
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [isLoggedIn, matchId]);

    useEffect(() => {
        if (!autoPlay) return undefined;
        if (step >= moves.length) {
            setAutoPlay(false);
            return undefined;
        }
        const timer = window.setInterval(() => {
            setStep(prev => {
                if (prev + 1 >= moves.length) {
                    setAutoPlay(false);
                    return moves.length;
                }
                return prev + 1;
            });
        }, 1000);
        return () => window.clearInterval(timer);
    }, [autoPlay, step, moves.length]);

    const board = useMemo(() => buildBoardAtStep(moves, step), [moves, step]);
    const currentMove = step > 0 ? moves[step - 1] : null;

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
                    <span className="section-label">XEM LẠI VÁN CỜ</span>
                    <h1>
                        {match
                            ? `${match.redDisplayName || match.redUsername} (Đỏ) vs ${match.blackDisplayName || match.blackUsername} (Đen)`
                            : `Trận #${matchId}`}
                    </h1>
                    {match && (
                        <p>
                            Kết quả: <strong>{match.matchStatus}</strong>
                            {match.endReason ? ` · Lý do: ${match.endReason}` : ""}
                            {` · Tổng ${moves.length} nước đi`}
                        </p>
                    )}
                </div>
                <Link to="/history" className="feature-btn">
                    ← Lịch sử trận đấu
                </Link>
            </header>

            {loading ? (
                <section className="feature-card">Đang tải dữ liệu ván cờ...</section>
            ) : error ? (
                <section className="feature-card">{error}</section>
            ) : (
                <div className="replay-layout">
                    <section className="feature-card">
                        <div className="replay-board-grid">
                            {board.map((rowData, r) =>
                                rowData.map((piece, c) => {
                                    const highlight =
                                        currentMove &&
                                        ((currentMove.fromRow === r && currentMove.fromCol === c) ||
                                            (currentMove.toRow === r && currentMove.toCol === c));
                                    return (
                                        <div
                                            key={`${r}-${c}`}
                                            className={`replay-cell ${highlight ? "is-highlight" : ""}`}
                                        >
                                            {piece && (
                                                <span className={`replay-piece ${piece.color}`}>
                                                    {piece.label}
                                                </span>
                                            )}
                                        </div>
                                    );
                                })
                            )}
                        </div>

                        <div className="replay-controls">
                            <button
                                type="button"
                                className="feature-btn"
                                disabled={step === 0}
                                onClick={() => {
                                    setAutoPlay(false);
                                    setStep(0);
                                }}
                            >
                                ⏮ Đầu
                            </button>
                            <button
                                type="button"
                                className="feature-btn"
                                disabled={step === 0}
                                onClick={() => {
                                    setAutoPlay(false);
                                    setStep(s => Math.max(0, s - 1));
                                }}
                            >
                                ◀ Lùi
                            </button>
                            <button
                                type="button"
                                className="feature-btn primary"
                                disabled={moves.length === 0}
                                onClick={() => {
                                    if (step >= moves.length) setStep(0);
                                    setAutoPlay(v => !v);
                                }}
                            >
                                {autoPlay ? "⏸ Tạm dừng" : "▶ Tự phát"}
                            </button>
                            <button
                                type="button"
                                className="feature-btn"
                                disabled={step >= moves.length}
                                onClick={() => {
                                    setAutoPlay(false);
                                    setStep(s => Math.min(moves.length, s + 1));
                                }}
                            >
                                Tiến ▶
                            </button>
                            <button
                                type="button"
                                className="feature-btn"
                                disabled={step >= moves.length}
                                onClick={() => {
                                    setAutoPlay(false);
                                    setStep(moves.length);
                                }}
                            >
                                Cuối ⏭
                            </button>
                        </div>

                        <p style={{ textAlign: "center", marginTop: 10, opacity: 0.8 }}>
                            Nước {step} / {moves.length}
                        </p>
                    </section>

                    <section className="feature-card">
                        <h3 style={{ marginTop: 0 }}>Danh sách nước đi</h3>
                        {moves.length === 0 ? (
                            <p>Trận đấu chưa có nước đi nào.</p>
                        ) : (
                            <div className="replay-moves-list">
                                {moves.map((m, idx) => (
                                    <button
                                        key={m.id || idx}
                                        type="button"
                                        className={`replay-move-btn ${step === idx + 1 ? "active" : ""}`}
                                        onClick={() => {
                                            setAutoPlay(false);
                                            setStep(idx + 1);
                                        }}
                                    >
                                        <span>
                                            <strong>#{m.moveNumber}</strong>{" "}
                                            {m.playerColor === "RED" ? "Đỏ" : "Đen"}:{" "}
                                            {m.pieceLabel} ({m.fromRow},{m.fromCol}) → ({m.toRow},{m.toCol})
                                        </span>
                                        <span>
                                            {m.capturedPieceLabel ? `Bắt ${m.capturedPieceLabel}` : ""}
                                            {m.givesCheck ? " · Chiếu!" : ""}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </section>
                </div>
            )}
        </main>
    );
}

export default MatchReplayPage;
