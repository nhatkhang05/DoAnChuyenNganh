# Bước 8a – Nối frontend: đăng nhập + bệnh nhân

**Chỉ làm khi backend bước 1–4 đã chạy.** Làm trong `frontend/`. Giao diện giữ nguyên 100%.

Hiện tại `ClinicProvider` (`src/store/ClinicContext.tsx`) giữ dữ liệu trong localStorage và gọi các hàm luật ở `src/store/domain/*`.
Mục tiêu: các thao tác đăng nhập / đăng ký / OTP / đặt lịch gọi **API backend** thay vì hàm domain.

Cách làm (giữ đơn giản):
1. Tạo `src/api/client.ts`: hàm `api(method, path, body?)` dùng `fetch`, địa chỉ `import.meta.env.VITE_API_URL`, tự gắn `Authorization: Bearer <token>`, token lưu ở `sessionStorage` (mỗi tab 1 người). Lỗi trả về lấy `message` từ backend. Gặp 401 thì xóa token và về trang đăng nhập.
2. Tạo `src/api/` từng nhóm hàm nhỏ: `auth.ts`, `appointments.ts` (mỗi hàm 1 endpoint, có kiểu dữ liệu).
3. Các thao tác trong `clinicContext.ts` hiện trả `string | null` hoặc `Reply<T>` **đồng bộ**. Đổi thành `Promise` và sửa chỗ gọi trong các trang: `DangNhap.tsx`, `benh-nhan/*`. Giữ nguyên cách hiện lỗi (`Notice`), thêm trạng thái "đang xử lý" cho nút bấm để không bấm 2 lần.
4. Dữ liệu hiển thị (danh sách bác sĩ, khung giờ còn chỗ, lịch của tôi) lấy từ API khi vào trang, không đọc từ `db` nữa. Bản đồ trạng thái DB → giao diện: `DA_DAT→booked, DA_DEN→arrived, DA_KHAM→done, DA_HUY→cancelled`.
5. Mã OTP: backend in ra console. Trong giai đoạn này **bỏ phần hiện mã trên màn hình**, bắt người dùng đọc mã ở console backend (hoặc tạm giữ nếu `VITE_DEMO_TOOLS=true` và backend trả mã trong response ở chế độ dev).
6. Chưa xóa `store/domain/*` và `tests/rules.test.ts` – chúng vẫn là đặc tả để so khớp với backend.

Cách kiểm tra: chạy backend + frontend, đăng ký tài khoản mới bằng OTP trong console, đặt lịch, thử đặt người thứ 4 vào cùng giờ (mở 4 trình duyệt hoặc đặt bằng 4 tài khoản), đổi và hủy lịch.
