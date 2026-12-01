# Bước 8a – Nối giao diện: nền chung, đăng nhập, đăng ký, quên mật khẩu

Làm SAU bước 7b (backend build, lint, test xanh). **Chỉ làm 8a, xong thì dừng.** File cũ `08a-noi-front-dang-nhap.md` và `08b-noi-front-nhan-vien.md` được các file 08a, 08b, 08c, 08d mới thay thế, đừng chạy file cũ.

Đọc `AGENTS.md` trước. **Giao diện (màu, bố cục, chữ) giữ nguyên 100%**, chỉ đổi nơi lấy dữ liệu. Làm trong `frontend/` (riêng mục 1 sửa nhẹ `backend/src/main.ts`). Giao diện hiện dùng kho dữ liệu giả `store/` (`db` lưu localStorage + hàm luật trong `store/domain/*`). Mục tiêu cả đợt 8a–8d: mọi trang lấy dữ liệu từ API backend thật (`http://localhost:3000/api`), rồi bỏ kho giả. Đọc ít file nhất có thể, đọc tên file thật trong `frontend/src` (tên thư mục đã đổi sang tiếng Việt không dấu).

**Quan trọng:** làm theo 4 lượt (8a, 8b, 8c, 8d). Trong lúc chưa xong cả 4 lượt, các trang chưa nối vẫn đọc dữ liệu giả cũ nên chạy chưa đúng, đó là bình thường. **Không cố sửa các trang chưa được giao.**

## 1. Cho phép frontend gọi backend (CORS)
Trong `backend/src/main.ts` bật CORS cho `http://localhost:5173` (và `http://127.0.0.1:5173`), cho phép header `Authorization` và `Content-Type`. Chưa có thì thêm, có rồi thì báo lại.

## 2. Lớp gọi API: thư mục `frontend/src/api/`
- `client.ts`: hàm `goiApi<T>(phuongThuc, duongDan, body?)` dùng `fetch`, địa chỉ lấy từ `API_URL` trong `src/env.ts`. Tự gắn `Authorization: Bearer <token>`. Token lưu ở `sessionStorage` (mỗi tab một người, để demo hai vai trò trên hai tab). Bọc `try/catch` khi đọc ghi `sessionStorage`.
  - Lỗi từ backend có dạng `{ message }`: ném lỗi với `message` đó. Nếu `message` là mảng (lỗi kiểm tra dữ liệu) thì nối các câu bằng khoảng trắng. Không nối được backend (fetch lỗi) thì báo `Không kết nối được máy chủ. Vui lòng thử lại.`
  - Gặp **401** ở request thường (không phải lúc đăng nhập): xóa token và đưa người dùng về trang đăng nhập (`/dang-nhap` hoặc đường dẫn đăng nhập hiện có), kèm câu báo "Phiên đăng nhập đã hết hoặc tài khoản bị khóa."
- `chuyen-doi.ts`: **một file duy nhất** chứa mọi hàm chuyển đổi giữa API và giao diện, để không sửa rải rác từng trang. Có kèm test Vitest nhỏ `frontend/tests/chuyen-doi.test.ts` (chạy bằng lệnh test có sẵn của frontend, nếu frontend chưa có Vitest cho thư mục này thì dùng đúng cách `tests/rules.test.ts` đang chạy):
  - Ngày: API `YYYY-MM-DD` ↔ giao diện `dd/MM/yyyy`.
  - Giờ ghi nhận (`paidAt`, `deliveredAt`, `arrivedAt`, ISO UTC như `2026-11-30T10:08:16.656Z`) → `HH:mm` theo múi giờ `Asia/Ho_Chi_Minh` (dùng `Intl`/`toLocaleTimeString` có `timeZone`).
  - Vai trò: `BENH_NHAN→patient, LE_TAN→receptionist, BAC_SI→doctor, DUOC_SI→pharmacist, THU_NGAN→cashier, ADMIN→admin`.
  - Trạng thái lịch: `DA_DAT→booked, DA_DEN→arrived, DA_KHAM→done, DA_HUY→cancelled` (`DANG_KHAM` coi như `arrived`, `KHONG_DEN` coi như `cancelled` nhưng giữ cờ để trang nào cần hiển thị riêng).
  - Giới tính: đọc `backend` xem đang trả `NAM/NU` hay gì, ánh xạ sang `male/female` và ngược lại.
  - Tiền luôn là số (`Number(...)`).
- `xac-thuc.ts`: mỗi hàm một endpoint của `auth` (có kiểu dữ liệu): đăng nhập, `me`, gửi OTP (`purpose` `DANG_KY` hoặc `QUEN_MAT_KHAU`), xác thực OTP, đăng ký (**phải gửi thêm `code`**), đặt lại mật khẩu. Đọc `backend/src/auth/auth.controller.ts` và `auth.dto.ts` để lấy đúng tên trường, đừng đoán.

## 3. Phiên đăng nhập
- Tạo `frontend/src/phien/` (provider + hook `useSession`) giữ `user` (id, họ tên, tên đăng nhập, email, vai trò theo kiểu giao diện) lấy từ `GET /auth/me`; có `login`, `logout`, `dangTai` (đang kiểm tra phiên). Mở trang khi đã có token thì gọi `me` để biết ai đang đăng nhập; lỗi 401 thì xóa token.
- Sửa `RequireRole`, `PatientLayout`, `StaffLayout` và nơi chuyển trang theo vai trò sau đăng nhập để dùng `useSession` thay cho kho cũ. Giữ nguyên cách chuyển trang theo vai trò hiện có. Trong lúc `dangTai` thì hiện màn hình chờ rất đơn giản (không nhấp nháy về trang đăng nhập).
- Gắn `Provider` mới trong `main.tsx`/`App.tsx`. Kho cũ (`ClinicProvider`) **tạm giữ** cho các trang chưa nối, sẽ xóa ở 8d. Nếu hai file `store/clinicContext.ts` và `store/ClinicContext.tsx` đang trùng tên gây nhầm, đổi `clinicContext.ts` thành tên khác rõ nghĩa và sửa import.

## 4. Trang đăng nhập, đăng ký, quên mật khẩu (`pages/DangNhap.tsx`, `components/OtpSection.tsx`, `OtpInput.tsx` nếu có)
- Nối vào `xac-thuc.ts`. Các thao tác đổi thành bất đồng bộ (`async`), nút bấm có trạng thái "đang xử lý" và khóa lúc đang gọi để không bấm hai lần. Giữ nguyên cách hiện lỗi (`Notice`) và chữ báo lỗi, vì backend trả lại đúng câu tiếng Việt của luật cũ.
- Đăng ký: gửi OTP → nhập mã → xác thực → gửi form kèm `code`. Số điện thoại gửi 10 chữ số. Đếm ngược 45 giây gửi lại lấy theo phản hồi 429 của backend hoặc đếm phía giao diện như hiện tại.
- **Mã OTP**: backend in mã ra cửa sổ chạy backend. Bỏ phần hiện mã trên màn hình; thay bằng dòng "Mã đã được gửi. Hãy xem trong cửa sổ chạy backend." chỉ hiện khi `DEMO_TOOLS` bật.
- Trang đăng nhập đang có phần "tài khoản mẫu" (khi `DEMO_TOOLS`): giữ lại, dùng đúng các tên đăng nhập backend có (`admin`, `letan`, `benhnhan`, `bacsi`, `duocsi`, `thungan`, mật khẩu `123456`).

## 5. Dọn nhỏ
- `frontend/.env` không được đưa lên Git: đảm bảo `frontend/.gitignore` có dòng `.env`, tạo hoặc giữ `frontend/.env.example` (có `VITE_API_URL=http://localhost:3000/api` và `VITE_DEMO_TOOLS=true`). **Không chạy lệnh git.**

## Kiểm tra cuối
Chạy `npm run build` và `npm run lint` trong `frontend/` (và `backend/` vì đụng `main.ts`), cộng test của frontend, báo kết quả thật. Viết 5–10 dòng tiếng Việt đơn giản: đã làm gì, file nào, cách chạy thử (đăng ký một bệnh nhân mới bằng OTP trong console backend, đăng nhập `admin` rồi `benhnhan`, quên mật khẩu, bị khóa giữa chừng thì bị đưa về trang đăng nhập), chỗ nào chưa chắc.
