# Bước 4c – Sửa nhỏ cho lịch làm việc

Làm SAU KHI bước 4b (cả lượt 1 và lượt 2) đã xong và build, lint, test đều xanh.
Đây là các chỗ chưa gọn đã ghi lại khi xem code lượt 1. Không đổi cách hoạt động chính, chỉ chặn nhập sai và tránh xử lý thừa.

Đặt tên theo AGENTS.md (tiếng Việt không dấu trong code, API và JSON dùng tiếng Anh).
Chỉ sửa trong `backend/src/lich-lam-viec/`, `backend/src/lich-hen/lich-hen.service.ts` và các file test tương ứng trong `backend/test/`.

## 1. `saoChepTuan` – kiểm tra đúng thứ Hai
- `fromMonday` và `toMonday` phải là ngày thứ Hai (dùng giờ địa phương, `new Date(nam, thang - 1, ngay).getDay() === 1`).
- Sai thì ném `BadRequestException('Ngày đầu tuần phải là thứ Hai.')`.
- Lý do: nhập nhầm sang thứ khác thì các ca bị lệch thứ mà không ai biết.

## 2. `saoChepTuan` – bỏ qua bác sĩ đang bị khóa
- Khi lấy ca nguồn, bỏ qua các ca của bác sĩ có `tai_khoan.trang_thai = 'LOCKED'`.
- Lý do: bệnh nhân không đặt được bác sĩ bị khóa, nên tạo ca cho họ là thừa và dễ gây hiểu nhầm trên màn hình quản trị.

## 3. `layDanhSach` – giới hạn khi không truyền ngày
- Nếu không có cả `from` và `to`, mặc định `from` = hôm nay và `to` = hôm nay + 30 ngày.
- Lý do: tránh trả về toàn bộ ca từ trước tới nay khi dữ liệu nhiều lên.

## 4. `xoaCa` – khóa dòng bác sĩ giống `taoCa`
- Trong transaction, khóa dòng bác sĩ (`pessimistic_write`) trước khi kiểm tra lịch đang đặt.
- Lý do: cùng một kiểu khóa với thêm ca và đặt lịch, để hai thao tác chạy cùng lúc không đè lên nhau.

## 5. `_luuTrongGiaoDich` (lich-hen.service.ts) – đổi thứ tự khóa để tránh kẹt chéo
- Khi ĐỔI lịch, hiện đang khóa dòng lịch cũ trước rồi mới khóa dòng bác sĩ. Còn `baoNghiCa` thì khóa bác sĩ trước rồi mới sửa các lịch. Hai thao tác chạy đúng lúc nhau có thể chờ nhau mãi (deadlock) và MySQL sẽ hủy một bên, bệnh nhân thấy lỗi 500.
- Sửa: luôn khóa dòng bác sĩ (bác sĩ của lịch MỚI) TRƯỚC, rồi mới đọc và khóa lịch cũ. Giữ nguyên các kiểm tra khác.
- Lỗi này hiếm (cần hai thao tác trùng thời điểm) nhưng sửa chỉ là đổi thứ tự vài dòng.

## 6. `baoNghiCa` – đặt tên trường trả về bằng tiếng Anh
- Quy ước của dự án: tên trường JSON dùng tiếng Anh. Hiện kết quả đang trả `soLichHuy` và `benhNhanKhongCoTaiKhoan` (tên này nằm trong prompt 04b gốc, lẫn tiếng Việt).
- Đổi thành `cancelledCount` và `patientsWithoutAccount` (mỗi phần tử vẫn có `fullName` và `phone`). Cập nhật các test dùng tên cũ.
- Làm trước khi nối giao diện (bước 8b) để giao diện dùng đúng tên mới.

## 7. `taoCa` – kết quả trả về thiếu tên bác sĩ và chuyên khoa
- Khi thêm ca mới (`POST /admin/schedules`), kết quả đang có `doctorName` và `specialty` rỗng vì chưa nạp quan hệ.
- Sửa: sau khi lưu, lấy tên bác sĩ và chuyên khoa (đã có sẵn bác sĩ ở bước kiểm tra đầu hàm, cần nạp thêm `chuyenKhoa`) để trả về giống như `GET /admin/schedules`.

## Test cần thêm (Vitest)
- `copy-week` với `fromMonday` hoặc `toMonday` không phải thứ Hai thì bị từ chối (400).
- `copy-week` không sao chép ca của bác sĩ đang bị khóa.
- `layDanhSach` không truyền `from` và `to` thì chỉ trả các ca trong 30 ngày tới.
- Đặt lịch vào khung giờ của ca vừa chuyển sang NGHI giữa chừng thì bị từ chối ngay trong transaction (409 "Bác sĩ không có lịch làm việc vào giờ này."), gọi thẳng `_luuTrongGiaoDich` mà không qua bước kiểm tra trước để test đúng lớp kiểm tra thứ hai.
- Kết quả `baoNghiCa` có `cancelledCount` và `patientsWithoutAccount`.

Cuối cùng chạy `npm run build`, `npm run lint`, `npm run test`.
