# Bước 4 – Bác sĩ, khung giờ theo ca làm việc, đặt / đổi / hủy lịch

Luật cũ vẫn giữ: `frontend/src/store/domain/dat-lich.ts` (tối đa 3 người/khung, không trùng giờ của chính bệnh nhân, đổi lịch sửa chính lịch cũ, câu báo lỗi tiếng Việt).
**Luật mới (quan trọng hơn): khung giờ không còn cố định 8:00–15:30 cho mọi người, mà sinh từ bảng `lich_lam_viec`** do quản trị viên xếp.
Làm trước bước 2b (3 entity có cột mới). Module `appointments` + `doctors`.

## 0. Một chỗ duy nhất lấy "bây giờ"
Tạo `thoi-gian.service.ts` (`ThoiGianService.bayGio(): Date`). Mọi luật về "đã qua / còn dưới 30 phút / hôm nay" **chỉ gọi hàm này**, không gọi `new Date()` rải rác. Nếu `.env` có `GIO_GIA_LAP` (vd `2026-11-24T09:15:00`) thì trả giờ đó (dùng khi demo ngoài giờ làm việc), không có thì trả giờ thật.

## 1. Sinh khung giờ từ ca
**Đã viết sẵn và có test** trong `backend/src/dung-chung/quy-tac-lich.ts` (`sinhKhungGio`, `khungConDatDuoc`, hằng `SUC_CHUA_KHUNG = 3`). **Dùng lại, không viết lại.** Hàm `sinhKhungGio(gioBatDau, gioKetThuc, thoiLuongPhut): string[]`: từ giờ bắt đầu, cứ cộng `thoiLuongPhut` cho đến khi khung cuối còn **kết thúc không quá** giờ kết thúc.
Ví dụ `08:00–11:30`, 30 phút → `08:00, 08:30, ..., 11:00` (7 khung). `13:30–16:00` → `13:30 ... 15:30` (5 khung).

## 2. Endpoint
- `GET /specialties` – chuyên khoa đang `hoat_dong`.
- `GET /doctors?specialtyId=&date=YYYY-MM-DD` – bác sĩ đang nhận lịch (tài khoản không `LOCKED`). Mỗi bác sĩ trả: `id`, `fullName`, `specialty`, `price`, và **hồ sơ** `title` (hoc_vi), `position` (chuc_vu), `strengths` (the_manh), `experienceYears`, `intro`.
  Nếu có `date`: thêm `hasShift` (ngày đó có ca `LAM` không) và `freeSpots` (tổng số chỗ còn lại của các khung **còn đặt được** trong ngày đó). Bác sĩ không có ca vẫn được trả về (`hasShift: false`) để giao diện hiện xám và gợi ý bác sĩ khác cùng chuyên khoa.
- `GET /doctors/:id` – hồ sơ 1 bác sĩ (cùng các trường trên).
- `GET /doctors/:id/slots?date=YYYY-MM-DD` – danh sách khung giờ của ngày đó, mỗi khung: `time`, `remaining` (3 trừ số lịch không phải `DA_HUY` / `KHONG_DEN`), `full` (`remaining <= 0`), `bookable` (còn chỗ **và** chưa qua **và** còn cách bây giờ ít nhất 30 phút). Chỉ lấy từ ca `trang_thai = 'LAM'`; không có ca thì trả mảng rỗng và `hasShift: false`.
- `POST /appointments` { doctorId, date, time, reason } – đặt lịch cho bệnh nhân đang đăng nhập. **Đặt xong là chốt luôn**, trạng thái `DA_DAT`, không chờ lễ tân.
- `PATCH /appointments/:id` { doctorId, date, time, reason } – đổi lịch (sửa chính lịch cũ). Chỉ khi `DA_DAT`. Áp dụng **đủ các kiểm tra như đặt mới**.
- `POST /appointments/:id/cancel` – chỉ khi `DA_DAT` và chưa qua ngày. Ghi `trang_thai = 'DA_HUY'`, `ly_do_huy = 'Bệnh nhân tự hủy'`.
- `GET /appointments/mine` – lịch sử của bệnh nhân (bác sĩ, chuyên khoa, `ly_do_huy` nếu bị hủy, tình trạng đơn thuốc / hóa đơn nếu có).
- Chỉ vai trò BENH_NHAN dùng các endpoint đặt lịch. `GET /specialties`, `GET /doctors*` cho mọi người đã đăng nhập.

## 3. Các kiểm tra khi đặt hoặc đổi (đúng thứ tự, mỗi lỗi 1 câu tiếng Việt rõ ràng)
1. Bác sĩ tồn tại và không bị khóa.
2. Ngày không ở quá khứ và không sau `ngayDatToiDa(homNay)` (tuần sau mở đặt vào Chủ nhật; thứ 5 và thứ 6 là lúc bác sĩ báo nghỉ, quản trị chốt lịch).
3. Bác sĩ **có ca `LAM` trong ngày đó** và `time` đúng là 1 khung do `sinhKhungGio` sinh ra từ ca ấy. Không thì 409 `Bác sĩ không có lịch làm việc vào giờ này.`
4. Khung giờ chưa qua và còn cách bây giờ ≥ 30 phút (`Khung giờ này đã qua hoặc quá sát giờ khám.`).
5. Trong **1 transaction**: khóa dòng `bac_si` (`SELECT ... FOR UPDATE`, TypeORM `lock: { mode: 'pessimistic_write' }`), đếm lịch có `trang_thai` khác `DA_HUY` và khác `KHONG_DEN` của đúng bác sĩ + ngày + giờ. Đủ 3 thì 409 `Khung giờ này đã đủ 3 người đặt. Vui lòng chọn giờ khác.`
6. Bệnh nhân trùng giờ ở bác sĩ khác: kiểm tra trong service **và** bắt lỗi UNIQUE `uq_bn_gio` (409 `Bạn đã có một lịch khám khác vào đúng ngày giờ này.`).
7. Lý do khám tối đa 255 ký tự.

## 4. Test Vitest bắt buộc
- `sinhKhungGio` đã có test sẵn (`backend/test/quy-tac-lich.spec.ts`), không cần viết lại.
- Đặt vào ngày bác sĩ **không có ca** bị từ chối; đặt vào ca `NGHI` bị từ chối; đặt giờ ngoài ca (vd 12:00) bị từ chối.
- Đặt người thứ 4 vào cùng khung bị từ chối; chạy 5 yêu cầu đặt **song song** vào 1 khung còn 3 chỗ thì đúng 3 thành công, 2 thất bại.
- Đặt khung giờ còn < 30 phút (dùng `GIO_GIA_LAP` hoặc `ThoiGianService` giả) bị từ chối.
- `GET /doctors?date=` trả `hasShift: false` cho bác sĩ không có ca.
