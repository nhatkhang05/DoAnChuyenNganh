# Bước 1 – Dựng nền backend

Làm trong `backend/`. Đọc `AGENTS.md` ở gốc. Chỉ làm các việc dưới đây.

1. `src/app.module.ts`: đổi `synchronize: true` thành `synchronize: false`. Giữ nguyên phần còn lại.
2. `src/main.ts`:
   - `app.setGlobalPrefix('api')`
   - `app.enableCors({ origin: 'http://localhost:5173' })` (địa chỉ frontend Vite)
   - Bật kiểm tra dữ liệu đầu vào toàn cục (dùng `ValidationPipe` với `whitelist: true`, cài `class-validator` và `class-transformer`).
   - Cổng lấy từ `PORT`, mặc định 3000.
3. Thêm bộ lọc lỗi chung (`HttpExceptionFilter`) để mọi lỗi trả về dạng `{ "message": "..." }` (tiếng Việt, giữ nguyên message mình đặt).
4. Tạo `backend/.env.example` (không có mật khẩu thật): `DB_HOST, DB_PORT, DB_USERNAME, DB_PASSWORD, DB_DATABASE, PORT, JWT_SECRET, JWT_EXPIRES_IN`. Đảm bảo `.env` có trong `.gitignore`.
5. Thêm 1 endpoint thử `GET /api/health` trả `{ "ok": true }` và chạy 1 câu `SELECT 1` để xác nhận nối được MySQL.
6. Thêm `backend/.gitignore` nếu thiếu: `node_modules`, `dist`, `*.tsbuildinfo`, `.env`.

Xong thì: `npm run build`, `npm run lint`, `npm run start:dev`, rồi mở http://localhost:3000/api/health.
Nếu không nối được MySQL, nói rõ lỗi gì (sai mật khẩu, chưa import schema, sai cổng...) – đừng đoán.
