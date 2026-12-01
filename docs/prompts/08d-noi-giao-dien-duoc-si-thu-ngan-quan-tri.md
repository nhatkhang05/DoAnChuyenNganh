# Bước 8d – Nối giao diện: dược sĩ, thu ngân, quản trị, rồi bỏ kho dữ liệu giả

Làm SAU bước 8c. **Chỉ làm 8d, xong thì dừng.** Đọc `AGENTS.md` trước. Giao diện giữ nguyên, chỉ đổi nơi lấy dữ liệu. Dùng lại `src/api/client.ts`, `chuyen-doi.ts`, `useSession`. Đọc ít file nhất có thể. Tên trường và đường dẫn: đọc controller trong `backend/src/duoc-si/`, `thu-ngan/`, `quan-tri/`, đừng đoán.

Trang cần nối (đọc tên thật trong `frontend/src/pages/`): dược sĩ (đơn thuốc), thu ngân (hóa đơn), quản trị (tài khoản, danh mục thuốc, thống kê).

## 1. Lớp API: `duoc-si.ts`, `thu-ngan.ts`, `quan-tri.ts` trong `frontend/src/api/`
- Dược sĩ: `GET /pharmacy/prescriptions?status=pending|delivered`, `POST /pharmacy/prescriptions/:id/compute`, `POST /pharmacy/prescriptions/:id/deliver`.
- Thu ngân: `GET /cashier/invoices?status=pending|paid`, `POST /cashier/invoices/:id/pay` (body `{ method: 'cash' }`; chỉ tiền mặt).
- Quản trị: `GET/POST /admin/accounts`, `GET /admin/accounts/suggest-username?name=`, `POST /admin/accounts/:id/lock`, `DELETE /admin/accounts/:id`, `PATCH /admin/doctors/:id`, `GET/POST/PATCH /admin/medicines`, `POST /admin/medicines/:id/toggle`, `GET /admin/stats?range=today|week|month`.
Tiền luôn là số. Vai trò `LE_TAN, BAC_SI...` đổi qua `chuyen-doi.ts`.

## 2. Nối từng trang
- **Dược sĩ**: danh sách đơn chờ và đã giao từ API. "Tính tiền thuốc" gọi `compute`, "Giao thuốc" gọi `deliver` (backend chỉ cho giao khi đã thu tiền, hiện đúng câu lỗi của backend). Sau thao tác tải lại từ API.
- **Thu ngân**: danh sách hóa đơn chờ thu và đã thu từ API. Chỉ thu được khi tiền thuốc đã tính (hoặc không có đơn thuốc), hiện đúng câu lỗi backend. Hai hình thức chuyển khoản và quẹt thẻ vẫn bị khóa như giao diện hiện có.
- **Quản trị, tài khoản**: danh sách, tạo, khóa/mở khóa, xóa. Nút "Xóa" bật hay tắt theo `canDelete`, chữ lý do lấy từ `deleteReason` của API (không tự tính ở giao diện nữa). Gợi ý tên đăng nhập bác sĩ gọi `suggest-username`. Tạo bác sĩ gửi `specialty` (tên chuyên khoa) và `price`. Quản trị viên tự khóa hoặc tự xóa mình hiện đúng câu lỗi backend.
- **Quản trị, danh mục thuốc**: danh sách (kể cả thuốc ngừng bán), thêm, sửa, ngừng bán/bán lại. Phần chuyên khoa (nếu có trên giao diện) **chưa có API**: để hiển thị theo danh sách chuyên khoa lấy từ `GET /doctors` hoặc `config.ts`, chỉ xem, và ghi chú ngắn trong báo cáo cuối.
- **Quản trị, thống kê**: ba tab hôm nay, 7 ngày, tháng này đều lấy từ `GET /admin/stats?range=`. **Xóa dữ liệu mẫu** (`data/statsSample.ts`) và dòng ghi chú "dữ liệu mẫu". Các số: `revenue`, `cards`, `bars` (cột biểu đồ), `status`, `byDoctor`. Cột biểu đồ vẽ theo `bars` do backend trả về, chiều cao tính theo giá trị lớn nhất, tất cả bằng 0 thì vẽ cột thấp nhất, không chia cho 0.

## 3. Bỏ kho dữ liệu giả (chỉ làm khi mọi trang đã chạy qua API)
- Kiểm tra bằng tìm kiếm trong `frontend/src`: không còn trang nào dùng `useClinic`, `db`, `TODAY`, `slotTimes`, `statsSample`, `pastVisits`. Còn sót thì nối nốt.
- Xóa `store/ClinicContext.tsx` (hoặc tên đã đổi), `store/db.ts`, `store/selectors.ts` (nếu không còn dùng), `data/seed.ts`, `data/statsSample.ts`, `resetDemoData`, `TODAY`, `slotTimes` cố định khỏi `config.ts`.
- **Giữ lại** `store/domain/*.ts` và `tests/rules.test.ts` (đặc tả luật và 20 bài test): chỉnh để test vẫn chạy được sau khi xóa kho (`npm run test:rules` phải xanh); nếu test cần dữ liệu mẫu thì đưa dữ liệu đó vào ngay trong thư mục `tests/`. Ghi chú đầu các file domain: `Đặc tả luật nghiệp vụ, backend đã làm giống hệt. Giao diện không import file này.`
- Đặt `VITE_DEMO_TOOLS=false` trong `.env.example` và trong `.env` (`.env` không đưa lên Git).

## Kiểm tra cuối
`npm run build`, `npm run lint`, `npm run test:rules` (frontend) rồi báo kết quả thật. Viết 5–10 dòng tiếng Việt đơn giản: đã làm gì, file nào, cách chạy thử (cả vòng: bệnh nhân đặt lịch → lễ tân Đã đến → bác sĩ khám và kê đơn → dược sĩ tính tiền → thu ngân thu tiền → dược sĩ giao thuốc → bệnh nhân xem lịch sử; quản trị tạo bác sĩ mới, thử xóa tài khoản có dữ liệu bị từ chối, khóa tài khoản đang đăng nhập thì tab đó bị đưa về đăng nhập), chỗ nào chưa chắc.
