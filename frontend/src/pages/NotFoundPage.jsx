
import { Link } from "react-router";

function NotFoundPage() {

    return (
        <main className="route-page auth-page">

            <div className="auth-card">

                <span className="section-label">
                    ERROR 404
                </span>

                <h1>Không tìm thấy trang</h1>

                <p className="auth-description">
                    Đường dẫn bạn truy cập không tồn tại.
                </p>

                <Link to="/" className="btn btn-primary">
                    Trở về trang chủ
                </Link>

            </div>

        </main>
    );
}

export default NotFoundPage;
