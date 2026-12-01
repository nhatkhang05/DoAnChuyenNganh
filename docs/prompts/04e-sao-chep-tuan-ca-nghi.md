# Bước 4e – Sao chép tuần phải chép cả ca bị nghỉ đột xuất

Làm SAU bước 4c và 4d, khi build, lint, test đều xanh.
Đặt tên theo AGENTS.md (tiếng Việt không dấu trong code, API và JSON dùng tiếng Anh).
Chỉ sửa `backend/src/lich-lam-viec/lich-lam-viec.service.ts` và file test `backend/test/lich-lam-viec.spec.ts`.

## Vì sao phải sửa
Hằng tuần quản trị viên dùng `POST /admin/schedules/copy-week` để chép lịch tuần này sang tuần sau, rồi chỉ xóa ca của bác sĩ nào đã báo nghỉ.
Hiện hàm `saoChepTuan` chỉ lấy ca có `trangThai = LAM`. Nếu tuần nguồn có bác sĩ **nghỉ đột xuất** (ca đang là `NGHI`), ca đó bị bỏ sót, tuần sau bác sĩ thiếu đúng ca ấy mà không ai biết.
Nghỉ đột xuất chỉ là chuyện một lần của tuần đó, không có nghĩa tuần sau cũng nghỉ.

## Việc cần làm
1. Trong `saoChepTuan`, khi lấy ca ở tuần nguồn: lấy **cả ca `LAM` lẫn ca `NGHI`** (bỏ điều kiện `trangThai: TrangThaiCa.LAM` ở truy vấn ca nguồn).
2. Ca tạo ra ở tuần đích luôn là `trangThai = LAM`, `lyDoNghi = null` (code hiện tại đã đặt như vậy, giữ nguyên).
3. Giữ nguyên mọi quy tắc còn lại:
   - `fromMonday` và `toMonday` phải là thứ Hai.
   - Bỏ qua ca của bác sĩ đang bị khóa (`LOCKED`).
   - Không chép vào ngày đã qua.
   - Ca tuần đích mà chồng giờ với ca đã có (kể cả ca đang `NGHI` ở tuần đích) thì bỏ qua, không tạo trùng.
4. Chỉ sửa trong hàm `saoChepTuan`. Không đổi `layDanhSach`, `taoCa`, `xoaCa`, `baoNghiCa`.
5. Cập nhật chú thích đầu hàm: "Sao chép toàn bộ ca (kể cả ca đã nghỉ đột xuất) từ tuần nguồn sang tuần đích, ca mới luôn ở trạng thái LAM".

## Test cần thêm hoặc sửa (Vitest)
- Sửa test cũ nào đang khẳng định "ca NGHI không được chép" cho khớp quy tắc mới (nếu có).
- Tuần nguồn có 1 ca `LAM` và 1 ca `NGHI` của hai bác sĩ khác nhau: `createdCount` bằng 2, cả hai ca mới đều `LAM` và `lyDoNghi` là `null`.
- Tuần nguồn có ca `NGHI` của bác sĩ bị khóa: không được chép.
- Tuần đích đã có ca `NGHI` chồng giờ với ca nguồn: bỏ qua, không tạo trùng.

Cuối cùng chạy `npm run build`, `npm run lint`, `npm run test`.
