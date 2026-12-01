# Bước 9a – Giao diện bệnh nhân: xem hồ sơ bác sĩ khi chỉ chuột vào

Làm SAU bước 8b (trang bệnh nhân đã nối API). **Chỉ làm 9a, xong thì dừng.** Đọc `AGENTS.md` trước. Đây là yêu cầu của thầy: bệnh nhân đăng nhập, **chỉ chuột vào một bác sĩ thì hiện hồ sơ bác sĩ đó** (học vị/danh hiệu, chức vụ, giỏi nhất về bệnh nào, số năm kinh nghiệm, giới thiệu). Giữ phong cách giao diện hiện có (màu xanh ngọc, bo góc, bóng nhẹ của các thẻ khác), không đổi bố cục các phần khác.

Dữ liệu đã có sẵn, **không cần sửa backend**: `GET /api/doctors` trả cho mỗi bác sĩ `title` (học vị), `position` (chức vụ), `strengths` (thế mạnh), `experienceYears`, `intro`. Các trường này có thể là `null` (chưa nhập). Kiểu dữ liệu ở `frontend/src/api/benh-nhan.ts` và `types/index.ts` đã có từ bước 8b, kiểm tra lại và bổ sung nếu thiếu.

## Việc cần làm
1. Tạo một thành phần dùng chung `frontend/src/components/HoSoBacSi.tsx` hiển thị hồ sơ một bác sĩ: ảnh chữ cái đầu (giống thẻ hiện có), họ tên, chuyên khoa, học vị, chức vụ, "Giỏi nhất về", "Kinh nghiệm: N năm", đoạn giới thiệu, tiền khám. Trường nào `null` hoặc rỗng thì **ẩn dòng đó**. Nếu tất cả trường hồ sơ đều trống thì hiện một dòng "Bác sĩ chưa cập nhật hồ sơ."
2. Gắn vào **thẻ bác sĩ** ở trang chủ bệnh nhân và ở trang đặt lịch (mọi nơi đang hiện danh sách hoặc ô chọn bác sĩ):
   - **Máy tính (có chuột)**: chỉ chuột vào thẻ bác sĩ thì hiện khung hồ sơ nổi (popover) cạnh thẻ, rời chuột thì ẩn. Khung không che nút "Đặt lịch với bác sĩ", không làm lệch bố cục, không bị cắt ở mép màn hình (tự đổi bên khi sát mép).
   - **Điện thoại và bàn phím** (không có chuột): bấm vào tên hoặc ảnh bác sĩ, hoặc bấm phím Tab đến thẻ thì mở cùng nội dung đó dưới dạng cửa sổ giữa màn hình (modal) có nút "Đóng" và đóng được bằng phím Esc.
   - Nút "Đặt lịch với bác sĩ" **giữ nguyên hành vi** (không bị chặn bởi popover).
3. Trong trang đặt lịch, sau khi đã chọn bác sĩ, hiện hồ sơ gọn (dùng lại thành phần trên) ngay phần thông tin bác sĩ đang chọn để bệnh nhân vẫn xem được khi đang chọn giờ.
4. Không gọi thêm API (dữ liệu đã nằm trong danh sách bác sĩ đang tải). Không thêm thư viện mới; popover và modal tự viết bằng React + Tailwind, ngắn và dễ đọc, comment tiếng Việt đơn giản.

## Kiểm tra cuối
`npm run build`, `npm run lint` và test của frontend, báo kết quả thật. Viết 5–10 dòng tiếng Việt đơn giản: đã làm gì, file nào, cách chạy thử (đăng nhập `benhnhan`, chỉ chuột vào từng bác sĩ, vào trang đặt lịch, thử thu nhỏ cửa sổ trình duyệt để xem dạng modal, bác sĩ chưa có hồ sơ thì ra dòng "chưa cập nhật"), chỗ nào chưa chắc.
