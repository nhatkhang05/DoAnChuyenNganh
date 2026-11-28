# Bước 3 – Đăng nhập, đăng ký OTP, quên mật khẩu, phân quyền

Luật chi tiết: `frontend/src/store/domain/dang-nhap.ts` và các test "login / OTP / register / reset" trong `frontend/tests/rules.test.ts`.
Kiểm tra dữ liệu (độ dài tên đăng nhập, mật khẩu, email, số điện thoại): `frontend/src/lib/kiem-tra.ts` – làm giống hệt.

Làm module `auth` (+ `otp`) trong `backend/src/`. Cài `@nestjs/jwt`, `bcrypt` (hoặc `bcryptjs`).

Endpoint (tiền tố `/api` đã có):
- `POST /auth/login`  { identifier, password } – identifier là tên đăng nhập hoặc email. Trả `{ token, user }`. Sai thì chung 1 câu "Sai tên đăng nhập hoặc mật khẩu". Tài khoản `LOCKED` thì báo bị khóa. Cập nhật `lan_dang_nhap_cuoi`.
- `GET  /auth/me` – trả người đang đăng nhập.
- `POST /auth/otp` { email, purpose: 'DANG_KY' | 'QUEN_MAT_KHAU' } – tạo mã 6 số, lưu **bản băm** vào `otp_code`, in mã ra console backend. Giới hạn: sống 10 phút, gửi lại cách 45 giây. Đăng ký mà email đã có tài khoản thì báo lỗi; quên mật khẩu mà email chưa có thì cũng trả thành công chung chung (không lộ email nào đã đăng ký).
- `POST /auth/otp/verify` { email, code } – dùng cho bước xác thực đăng ký. Sai quá 5 lần thì khóa mã.
- `POST /auth/register` (cần OTP đã xác thực) – tạo `tai_khoan` (vai trò BENH_NHAN) + `benh_nhan` trong **1 transaction**.
- `POST /auth/reset-password` { email, code, newPassword, confirm }.

Phân quyền:
- `JwtAuthGuard`: đọc token, **tra DB mỗi request**; tài khoản bị khóa hoặc đã xóa thì 401 ngay.
- Decorator `@Roles('LE_TAN', ...)` + `RolesGuard`. Mã vai trò lấy từ `vai_tro.ma_vai_tro`.
- Đặt 2 guard này thành guard toàn cục, route công khai đánh dấu `@Public()`.

Tài khoản mẫu: **không viết script seed**. Đã có sẵn trong `database/seed-demo.sql` (11 tài khoản, mật khẩu `123456` đã băm bcrypt, gồm 6 bác sĩ có hồ sơ và ca làm việc). Backend chỉ cần đăng nhập được với chúng: kiểm tra bằng `bcrypt.compare('123456', mat_khau_hash)`. Tài khoản do quản trị viên tạo sau này cũng băm bằng bcrypt.

Test Vitest cho service: đăng nhập đúng/sai, tài khoản khóa, OTP hết hạn, OTP sai 5 lần, reset mật khẩu.
