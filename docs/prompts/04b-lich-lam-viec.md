# Bước 4b – Quản trị xếp ca, bác sĩ nghỉ đột xuất, "Lịch của tôi" của bác sĩ, thông báo

Làm sau bước 4. Module `schedules` + `notifications`. Cách phòng khám vận hành thật (để hiểu vì sao làm vậy):
mỗi tuần, vào thứ 5 hoặc thứ 6, quản trị viên nhắn qua Zalo cho bác sĩ để chốt lịch tuần sau; bác sĩ muốn nghỉ phải báo quản trị viên **trước 1 tuần**. Quản trị viên nhập ca vào hệ thống → bệnh nhân mới đặt được các ngày đó. Nghỉ đột xuất (ốm...) thì quản trị đánh dấu ca đó nghỉ, hệ thống báo bệnh nhân.

## Quản trị (chỉ ADMIN)
- `GET /admin/schedules?from=&to=&doctorId=` – các ca trong khoảng ngày, mỗi ca kèm số lịch đang đặt (`DA_DAT`/`DA_DEN`).
- `POST /admin/schedules` { doctorId, date, startTime, endTime, slotMinutes } – thêm 1 ca. Kiểm tra: bác sĩ không bị khóa; ngày không ở quá khứ; `endTime > startTime`; `slotMinutes` trong 15..60 và độ dài ca chia hết cho nó; **không chồng giờ** với ca khác của cùng bác sĩ trong ngày.
- `POST /admin/schedules/copy-week` { fromMonday, toMonday } – sao chép toàn bộ ca của tuần này sang tuần khác (tuần nào cũng gần giống tuần trước, quản trị chỉ chỉnh vài chỗ). Bỏ qua ca đã tồn tại; không sao chép vào ngày quá khứ; không sao chép ca đang `NGHI`. Trả số ca đã tạo.
- `DELETE /admin/schedules/:id` – chỉ khi ca chưa có lịch nào (`DA_DAT`, `DA_DEN`, `DA_KHAM`). Có rồi thì 409 `Ca này đã có bệnh nhân đặt. Hãy dùng "Nghỉ đột xuất" để báo bệnh nhân.`
- `POST /admin/schedules/:id/off` { reason } – **bác sĩ nghỉ đột xuất**. Trong **1 transaction**:
  1. Ca → `trang_thai = 'NGHI'`, `ly_do_nghi = reason`. Chỉ cho ca từ hôm nay trở đi và chưa `NGHI`.
  2. Mọi `lich_hen` của bác sĩ đó, đúng ngày, có `gio_kham` nằm trong ca (`>= gio_bat_dau` và `< gio_ket_thuc`), trạng thái `DA_DAT` hoặc `DA_DEN` → `DA_HUY`, `ly_do_huy = 'Bác sĩ nghỉ: ' + reason`. Lịch đã `DANG_KHAM`/`DA_KHAM` giữ nguyên.
  3. Mỗi bệnh nhân bị hủy **có tài khoản** (`benh_nhan.tai_khoan_id` không NULL) → thêm 1 dòng `thong_bao` (`loai = 'BAC_SI_NGHI'`) nội dung kiểu: `Lịch khám 09:30 ngày 25/11/2026 với BS Nguyễn Minh Anh đã bị hủy vì bác sĩ nghỉ. Bác sĩ cùng chuyên khoa còn lịch hôm đó: Võ Thanh Tùng. Vui lòng đặt lại.` (nếu không còn bác sĩ nào thì bỏ câu gợi ý, ghi `Vui lòng chọn ngày khác.`).
  4. Trả `{ soLichHuy, benhNhanKhongCoTaiKhoan: [{ fullName, phone }] }` – phần thứ hai là bệnh nhân vãng lai không nhận được thông báo, quản trị phải gọi điện.
- Khi tạo tài khoản bác sĩ (bước 7) **không** tự tạo ca. Ca do quản trị xếp sau.

## Bác sĩ (chỉ BAC_SI, chỉ xem lịch của chính mình)
- `GET /doctor/schedule?date=YYYY-MM-DD` – với mỗi khung giờ trong ca `LAM` của ngày đó trả: `time`, `count` (số lịch không phải `DA_HUY` / `KHONG_DEN`), `capacity` = 3, `full` (`count >= 3`), `patients: [{ fullName, reason, status }]`. Bác sĩ vừa có người đặt thì tải lại là thấy. Ca `NGHI` trả riêng kèm lý do.

## Thông báo (mọi người đã đăng nhập, chỉ thấy của mình)
- `GET /notifications` – mới nhất trước, kèm số chưa đọc.
- `POST /notifications/:id/read` – đánh dấu đã đọc (chỉ thông báo của chính mình, không thì 404).
- Bước đặt lịch (4) cũng nên tạo thông báo `DAT_LICH` cho bệnh nhân (tùy chọn, 1 dòng).

## Test Vitest bắt buộc
- Thêm ca chồng giờ bị từ chối; `copy-week` không tạo trùng khi chạy 2 lần.
- Xóa ca đã có lịch bị từ chối.
- `off`: 2 bệnh nhân đặt trong ca sáng → cả 2 thành `DA_HUY`, bệnh nhân đặt ca chiều **không** bị ảnh hưởng, 1 bệnh nhân có tài khoản nhận đúng 1 thông báo, bệnh nhân vãng lai nằm trong `benhNhanKhongCoTaiKhoan`; sau đó bệnh nhân đặt lại được ở bác sĩ khác (và đặt lại khung cũ của bác sĩ nghỉ thì bị từ chối vì ca `NGHI`).
- `GET /doctor/schedule`: khung có 3 người → `full: true`; bác sĩ A không xem được lịch bác sĩ B.
