import { useNavigate, Link } from "react-router";

const features = [
    {
        number: "01",
        symbol: "⚔",
        title: "Phòng chơi & Ghép nhanh",
        description:
            "Ghép trận nhanh theo ELO, tạo phòng riêng hoặc xem trực tiếp các kỳ thủ đang thi đấu.",
        to: "/rooms"
    },
    {
        number: "02",
        symbol: "♟",
        title: "Đấu với máy tính",
        description:
            "Rèn luyện chiến thuật với AI sử dụng Minimax, Alpha-Beta và ba mức độ khó.",
        to: "/game/computer"
    },
    {
        number: "03",
        symbol: "🏆",
        title: "Xếp hạng & Lịch sử",
        description:
            "Tích điểm ELO, leo bảng xếp hạng, xem lại từng nước đi và quản lý ván cờ đã lưu.",
        to: "/leaderboard"
    }
];

function FeatureCard({ number, symbol, title, description, to }) {
    const content = (
        <>
            <div className="feature-top">
                <span className="feature-number">{number}</span>
                <span className="feature-icon" aria-hidden="true">
                    {symbol}
                </span>
            </div>

            <h3>{title}</h3>
            <p>{description}</p>

            {to && (
                <span className="feature-arrow" aria-hidden="true">
                    ↗
                </span>
            )}
        </>
    );

    if (to) {
        return (
            <Link
                to={to}
                className="feature-card feature-card-link"
                aria-label={`${title}. Xem chức năng`}
            >
                {content}
            </Link>
        );
    }

    return <article className="feature-card">{content}</article>;
}

function HeroSection() {
    const navigate = useNavigate();

    return (
        <section className="hero">
            <div className="hero-content">
                <div className="eyebrow">
                    <span className="status-dot"></span>
                    CHIẾN THUẬT · KẾT NỐI · THỬ THÁCH
                </div>

                <h1>
                    Làm chủ thế cờ.
                    <br />
                    <span>Kết nối kỳ thủ.</span>
                </h1>

                <p className="hero-description">
                    Rèn luyện khả năng tư duy cùng trí tuệ nhân tạo,
                    khám phá các thế cờ và chuẩn bị cho những trận
                    tranh tài tại Kỳ Đạo Tranh Hùng.
                </p>

                <div className="hero-actions">
                    <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => navigate("/rooms")}
                    >
                        Phòng chơi
                        <span aria-hidden="true">↗</span>
                    </button>

                    <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => navigate("/game/computer")}
                    >
                        Đấu với máy
                        <span aria-hidden="true">♟</span>
                    </button>
                </div>

                <div className="hero-note">
                    <span aria-hidden="true">♟</span>
                    Nơi hội tụ những người yêu thích Cờ Tướng
                </div>
            </div>

            <div className="hero-visual">
                <div className="visual-label">
                    <span>XIANGQI</span>
                    <span>象棋</span>
                </div>

                <div className="duel-card">
                    <div className="player player-red">
                        <span className="player-caption">RED PLAYER</span>
                        <div className="chess-piece red-piece">帥</div>
                        <strong>Pháo Đầu</strong>
                    </div>

                    <div className="versus">
                        <span>VS</span>
                    </div>

                    <div className="player player-black">
                        <span className="player-caption">BLACK PLAYER</span>
                        <div className="chess-piece black-piece">將</div>
                        <strong>Bình Phong Mã</strong>
                    </div>
                </div>

                <div className="visual-footer">
                    <span>01 / STRATEGY</span>
                    <span>THINK BEFORE YOU MOVE</span>
                </div>
            </div>
        </section>
    );
}

function FeaturesSection() {
    return (
        <section className="features-section" id="features">
            <div className="section-heading">
                <div>
                    <span className="section-label">WHAT WE OFFER</span>
                    <h2>Trải nghiệm Cờ Tướng</h2>
                </div>

                <p>
                    Những công cụ và chức năng hỗ trợ bạn
                    bắt đầu một ván cờ, luyện tập và quản lý
                    quá trình chơi.
                </p>
            </div>

            <div className="features-grid">
                {features.map(feature => (
                    <FeatureCard
                        key={feature.number}
                        number={feature.number}
                        symbol={feature.symbol}
                        title={feature.title}
                        description={feature.description}
                        to={feature.to}
                    />
                ))}
            </div>
        </section>
    );
}

function HomePage() {
    return (
        <main id="home">
            <HeroSection />
            <FeaturesSection />
        </main>
    );
}

export default HomePage;
