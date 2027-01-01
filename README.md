# ♟️ BanCoTuong-23DTHA7 — Kỳ Đạo Tranh Hùng (Cờ Tướng Online & AI)

Ứng dụng web chơi **Cờ Tướng trực tuyến (Xiangqi Online)** hỗ trợ thi đấu PvP thời gian thực, gọi Video WebRTC, lưu/tải thế cờ, hệ thống ELO, bạn bè, khán giả và đấu với máy AI (Minimax + Alpha-Beta).  
Dự án được quản lý theo quy trình Agile/Scrum trên Jira: **[BanCoTuong-23DTHA7 (BAN Board)](https://svcntt2005.atlassian.net/jira/software/c/projects/BAN/list)**.

---

## 👥 Thành viên thực hiện
| Thành viên | Vai trò chính |
| :--- | :--- |
| **Nguyễn Xuân Trung (`svcntt2005` / `xtrun-max`)** | Nhóm trưởng, Phân tích nghiệp vụ (BA), Core Backend, Lưu/Tải & Lịch sử |
| **Võ Đinh Quốc Trường** | Backend API, Luật Cờ Tướng, Realtime Socket, ELO & Ghép trận |
| **tnhuyk5** | Frontend UI, Giao diện Bàn cờ, Chat/Video, Thông báo & Hồ sơ |

---

## 🛠️ Công nghệ sử dụng
- **Backend:** Java 21, Spring Boot 4.2.0, Spring Security + OAuth2 JWT, Spring WebSocket (STOMP), Spring Data JPA, Spring Scheduling.
- **Database:** MySQL / MariaDB (`ky_dao_tranh_hung`).
- **Frontend:** React, Vite, WebRTC (Video Chat), AI Engine (`Minimax` + `Alpha-Beta Pruning` + `Move Ordering`).

---

## ✨ Chức năng chính (Khớp 48 hạng mục Jira `BAN-1` → `BAN-48`)

### 1. `BAN-1` — Đăng ký, Đăng nhập & Quản lý phòng chơi
- Đăng ký tài khoản kèm xác thực **OTP 6 chữ số** (hiệu lực 5 phút, tối đa 5 lần nhập sai, gửi lại sau 60 giây).
- **Cronjob (`UnverifiedUserCleanupScheduler`)** tự động xóa tài khoản chưa kích hoạt OTP quá 24 giờ.
- Đăng nhập **JWT** (khóa tạm 15 phút khi sai 5 lần liên tiếp) & luồng **Quên mật khẩu 3 bước**.
- Sảnh chờ (Lobby) realtime: tạo phòng, đặt mật khẩu phòng, tìm kiếm/lọc trạng thái, sẵn sàng/bắt đầu, mời người chơi online.

### 2. `BAN-2` — Luật Cờ Tướng & Đồng hồ thi đấu
- Chuẩn hóa bàn cờ **10 hàng × 9 cột (90 giao điểm)** và đầy đủ luật di chuyển, ăn quân cho **7 loại quân** (*Tướng, Sĩ, Tượng, Xe, Pháo, Mã, Tốt*).
- Kiểm tra **Chiếu tướng**, **Chống lộ mặt Tướng**, **Chiếu bí / Bí nước** và kết thúc ván đấu.
- Đồng hồ đếm ngược **15 giây mỗi lượt** (tự động bỏ lượt khi hết giờ, xử thua AFK sau 3 lần bỏ lượt liên tiếp) và tổng thời gian trận đấu (`MatchTimeoutScheduler`, `MatchInteractionService`).

### 3. `BAN-3` — Tương tác trong trận, Lưu/Tải bàn cờ & Đấu với AI
- Thao tác trong trận: **Đầu hàng**, **Xin hòa**, **Xin đi lại (Undo)** và cơ chế giữ chỗ khi **mất kết nối (`MatchDisconnectService`)**.
- **Chat văn bản**, **Lịch sử nước đi** theo lượt và **Chat Video WebRTC** (`WebRtcSignalingController`, `RoomVideoChat`).
- **Lưu & Tải lại thế cờ (`/saved-games`)**: lưu trạng thái bàn cờ gắn với tài khoản, xem danh sách, tải lại để đánh tiếp hoặc xóa.
- **Chế độ Đấu với Máy AI** (`frontend/src/ai/`): thuật toán **Minimax + cắt tỉa Alpha-Beta** với nhiều cấp độ khó, phản hồi nhanh dưới 3 giây.

### 4. `BAN-41` — Tính năng mở rộng
- **Bạn bè (`/friends`):** Tìm kiếm, gửi/duyệt/từ chối lời mời kết bạn và mời vào phòng.
- **Bảng xếp hạng & Điểm ELO (`/leaderboard`):** Tự động tính điểm ELO sau trận PvP và xếp hạng kỳ thủ.
- **Ghép trận tự động (`Matchmaking`):** Hàng đợi tìm đối thủ tự động vào trận.
- **Thông báo Realtime (`Notifications`):** Chuông thông báo & đếm số chưa đọc.
- **Hồ sơ cá nhân (`/profile`)**, **Lịch sử & Xem lại ván cờ (`/history`, `/replay/:matchId`)**, và **Chế độ Khán giả (`/game/spectate/:roomCode`)**.

---

## 📁 Cấu trúc thư mục
```text
BanCoTuong-23DTHA7/
├── backend/                  # Java 21 + Spring Boot REST API, WebSocket, Schedulers
│   ├── src/main/java/...     # Controllers, Services, Entities, Repositories, Config
│   └── pom.xml
├── frontend/                 # React + Vite SPA, AI Engine (Minimax/Alpha-Beta), WebRTC
│   ├── src/ai/               # Thuật toán AI Cờ tướng
│   ├── src/components/       # Bàn cờ, Chat, Video WebRTC, Lobby
│   ├── src/pages/            # Login, Register, Rooms, Game, Friends, Leaderboard, Replay...
│   └── package.json
├── ky_dao_tranh_hung.sql     # File SQL khởi tạo CSDL MySQL
├── start-backend.ps1         # Script chạy nhanh Backend (port 8081)
└── start-frontend.ps1        # Script chạy nhanh Frontend (Vite dev server)
```

---

## 🚀 Hướng dẫn cài đặt & chạy dự án

### 1. Chuẩn bị Cơ sở dữ liệu (MySQL)
1. Tạo database tên `ky_dao_tranh_hung` và import file [`ky_dao_tranh_hung.sql`](./ky_dao_tranh_hung.sql).
2. Cấu hình user MySQL `kdt_app` (hoặc chỉnh lại `spring.datasource.username` trong `backend/src/main/resources/application.properties`).

### 2. Chạy Backend (Port `8081`)
Mở PowerShell tại thư mục gốc và chạy:
```powershell
.\start-backend.ps1 -DbPassword "mat_khau_mysql_cua_ban"
```
*(Backend mặc định lắng nghe tại `http://localhost:8081`).*

### 3. Chạy Frontend (React + Vite)
Mở một cửa sổ PowerShell khác:
```powershell
cd frontend
npm install
npm run dev
```
Hoặc chạy nhanh bằng `.\start-frontend.ps1` sau khi đã `npm install`.

---

## 📄 Giấy phép
Dự án phục vụ mục đích học tập & đồ án môn học lớp **23DTHA7**.
