# Cách dùng bộ prompt

Antigravity tự đọc `AGENTS.md` ở thư mục gốc, nên không cần dán lại các quy tắc chung.
Mỗi lần chỉ giao **1 bước**, gõ `@docs/prompts/<tên file>` rồi gửi. Xong bước nào, chạy thử, ổn mới sang bước kế (tiết kiệm quota, dễ sửa lỗi).

| Bước | File | Kết quả |
|---|---|---|
| 1 | `01-backend-nen.md` | Backend chạy, nối được MySQL, có `/api`, CORS |
| 2 | `02-entities.md` | Các Entity khớp `schema.sql` |
| 2b | `02b-cap-nhat-entities.md` | Thêm cột mới vào 3 entity (hồ sơ bác sĩ, ca nghỉ, giờ đến) |
| 3 | `03-dang-nhap.md` | Đăng nhập, đăng ký + OTP, quên mật khẩu, JWT, phân quyền |
| 4 | `04-dat-lich.md` | Hồ sơ bác sĩ, khung giờ sinh từ ca làm việc, đặt / đổi / hủy lịch, tối đa 3 người |
| 4b | `04b-lich-lam-viec.md` | Quản trị xếp ca, bác sĩ nghỉ đột xuất, "Lịch của tôi", thông báo |
| 5 | `05-le-tan.md` | Xác nhận đến (giờ ưu tiên), vãng lai vào khung gần nhất, sửa hồ sơ |
| 6 | `06-kham-thuoc-tien.md` | Bác sĩ khám → dược sĩ → thu ngân |
| 7 | `07-quan-tri.md` | Tài khoản, bác sĩ, thuốc, thống kê |
| 8 | `08a-noi-front-dang-nhap.md` | Frontend: đăng nhập + bệnh nhân gọi API |
| 9 | `08b-noi-front-nhan-vien.md` | Frontend: các vai trò nhân viên gọi API |
| 10 | `09-giao-dien-lich-lam-viec.md` | Giao diện mới: hồ sơ bác sĩ, chọn bác sĩ theo ngày, "Lịch của tôi", xếp ca, chuông |

## Trước khi bắt đầu
1. Cài MySQL 8 (hoặc Wampserver). Database mới: chạy `database/schema.sql` (phpMyAdmin → Import) – file này **xóa và tạo lại** database tên `phong_kham` với 14 bảng. Muốn tên khác thì đổi 3 chỗ `phong_kham` ở đầu file.
   **Database đã tạo sẵn từ file schema cũ:** đừng chạy `schema.sql`. Chọn database của bạn trong phpMyAdmin → Import `database/migration-01-lich-lam-viec.sql` (1 lần) để thêm cột mới.
2. Nạp dữ liệu mẫu: chọn database → Import `database/seed-demo.sql` (1 lần; tài khoản mẫu mật khẩu `123456`, 6 bác sĩ có hồ sơ, ca làm việc theo tuần; tuần sau mở đặt vào Chủ nhật, thứ 5 và thứ 6 là lúc bác sĩ báo nghỉ, quản trị chốt lịch). Muốn nạp lại thì xóa dữ liệu hoặc tạo lại database rồi chạy lại.
3. Trong `backend/.env` điền đúng DB_HOST, DB_PORT, DB_USERNAME, DB_PASSWORD, DB_DATABASE (đúng tên database bạn đang dùng). Tùy chọn khi demo ngoài giờ làm việc: `GIO_GIA_LAP=2026-11-24T09:15:00`.
4. Copy `backend-mau/src/dung-chung/quy-tac-lich.ts` vào `backend/src/dung-chung/` và `backend-mau/test/quy-tac-lich.spec.ts` vào `backend/test/` (các hàm luật lịch khám đã viết sẵn, có 16 test). Chạy test của backend, phải thấy 16 test mới đều qua.
5. Đừng nén `node_modules`, `dist`, `*.tsbuildinfo`. Đừng đưa file `.env` thật lên GitHub.

## Mẹo khi AI làm sai
- Dán đúng câu báo lỗi cho nó, đừng tả lại bằng lời.
- Nhắc: "Chỉ sửa file X, giữ nguyên phần còn lại."
- Bước nào chạy được thì lưu lại (git commit) trước khi sang bước sau.
