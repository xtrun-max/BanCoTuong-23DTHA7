
import { Link } from "react-router";
import RoomList from "../components/RoomList";

function RoomsPage() {
    return (
        <main className="route-page rooms-page">
            <section className="rooms-heading">
                <div className="rooms-heading-content">
                    <span className="section-label">
                        KỲ ĐẠO TRANH HÙNG
                    </span>

                    <h1>Phòng chơi trực tuyến</h1>

                    <p>
                        Tìm kiếm phòng chơi, kết nối với các kỳ thủ
                        và bắt đầu những trận đấu cờ tướng hấp dẫn.
                    </p>
                </div>

                <Link to="/" className="rooms-back-link">
                    ← Trở về trang chủ
                </Link>
            </section>

            <section className="rooms-content">
                <RoomList />
            </section>
        </main>
    );
}

export default RoomsPage;
