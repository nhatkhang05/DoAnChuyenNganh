# Bước 5a – Lễ tân: danh sách trong ngày, xác nhận đến, dời lịch, không đến, cấp số mới

Làm SAU bước 4e (build, lint, test đều xanh). Bước này thay cho nửa đầu của `05-le-tan.md` cũ. Nửa sau (khám vãng lai, hồ sơ bệnh nhân, danh sách báo bệnh nhân khi bác sĩ nghỉ) nằm ở `05b`. **Chỉ làm 05a, xong thì dừng.**

Đọc `AGENTS.md` trước. Đặt tên tiếng Việt không dấu trong code; API và JSON dùng tiếng Anh; mọi đường dẫn bắt đầu bằng `/api`; lỗi trả `{ "message": "câu tiếng Việt" }`.
Đọc ít file nhất có thể. Dùng lại, **không viết lại**: `backend/src/dung-chung/quy-tac-lich.ts` (`sinhKhungGio`, `gioUuTien`, `denTreQuaMuc`, `chonKhungGanNhat`, `chuanHoaGio`, `gioSangPhut`, `SUC_CHUA_KHUNG`) và `ThoiGianService` (`homNay()`, `bayGio()`, `gioHienTai()`). Không dùng `new Date()` trực tiếp để lấy giờ hiện tại (để còn thử bằng `GIO_GIA_LAP`).

## Cấu trúc
- Module mới `backend/src/le-tan/`: `le-tan.module.ts`, `le-tan.controller.ts`, `le-tan.service.ts`, `le-tan.dto.ts`. Đăng ký vào `AppModule`.
- Controller: `@Controller('reception')` và `@Roles('LE_TAN')` cho cả controller (làm giống `lich-lam-viec.controller.ts`).
- Làm DTO giống cách `lich-hen.dto.ts` đã làm.

## Quy tắc chung (bắt buộc)
1. **Thứ tự khóa**: luôn khóa dòng bác sĩ (`pessimistic_write`) TRƯỚC, rồi mới đọc và khóa dòng lịch hẹn. Cùng thứ tự với `datLich`, `doiLich`, `baoNghiCa` để không bị kẹt chéo.
2. Số chỗ trong khung đếm các lịch có trạng thái khác `DA_HUY` và `KHONG_DEN`, tối đa `SUC_CHUA_KHUNG` (3).
3. **Số thứ tự** = (số lớn nhất của `so_thu_tu` trong ngày đó, cho cả phòng khám) + 1, mỗi ngày bắt đầu lại từ 1. Tính trong transaction. Nếu gặp `ER_DUP_ENTRY` do trùng `uq_stt` thì thử lại tối đa 3 lần, vẫn lỗi thì trả 409 `Hệ thống đang bận, vui lòng thử lại.`
4. Đổi trạng thái bằng cách **khóa dòng lịch rồi kiểm tra lại trạng thái trong transaction** (người khác có thể đã đổi).
5. `priorityTime` luôn tính bằng `gioUuTien(gio_kham, gio_den)`, định dạng `HH:MM`. Lịch chưa có `gio_den` thì `priorityTime` là `null`.
6. Không bao giờ tự đổi sang bác sĩ khác. Bác sĩ cùng chuyên khoa chỉ là **gợi ý** để bệnh nhân tự chọn.

## Endpoint

### GET /reception/today?doctorId=
Danh sách lịch của **hôm nay** (mọi trạng thái), sắp theo `time`, rồi `id`. Lọc theo `doctorId` nếu có. Mỗi dòng:
`{ id, doctorId, doctorName, specialty, patient: { id, fullName, phone }, time, arrivedAt, queueNo, status, walkIn, reason, priorityTime }`.
`time` là `gio_kham` dạng `HH:MM`, `arrivedAt` là `gio_den` (hoặc `null`).

### POST /reception/appointments/:id/arrive
Bệnh nhân đến: `DA_DAT` → `DA_DEN`.
- Chỉ lịch của **hôm nay**, khác thì 400 `Chỉ xác nhận được lịch của hôm nay.`
- Lịch không còn ở `DA_DAT` (đã đến, đã hủy...) thì 400 `Lịch hẹn này không ở trạng thái "Đã đặt".` Không cấp số lần hai.
- Đến trễ quá 30 phút (`denTreQuaMuc(gio_kham, gioHienTai)`) thì 409 `{ message: 'Bệnh nhân đến trễ hơn 30 phút so với giờ hẹn. Hãy dời lịch hoặc báo không đến.', code: 'DEN_TRE' }`, **không đổi gì**.
- Còn lại: `gio_den` = giờ hiện tại, cấp số thứ tự (quy tắc chung 3), `DA_DEN`.
- Đến sớm vẫn cấp số ngay; bệnh nhân ngồi chờ tới giờ hẹn mới được gọi (nhờ `priorityTime`). Đến trễ ít hơn 30 phút thì số tự lớn hơn người đến đúng giờ, không cần cấp lại.
- Trả `{ id, queueNo, status, time, arrivedAt, priorityTime }`.

### POST /reception/appointments/:id/move-late
Dời lịch cho bệnh nhân đến trễ quá 30 phút, **giữ nguyên bác sĩ**. Sửa chính lịch cũ (không tạo lịch mới).
- Chỉ lịch `DA_DAT` của hôm nay, và đã trễ quá 30 phút. Chưa trễ quá thì 400 `Bệnh nhân chưa trễ quá 30 phút, hãy bấm "đã đến".`
- Trong transaction: khóa bác sĩ rồi khóa lịch; lấy các ca `LAM` của đúng bác sĩ đó hôm nay, sinh khung bằng `sinhKhungGio`; với mỗi ca gọi `chonKhungGanNhat(khung, gioHienTai, thoiLuongPhut)` (số người trong khung không tính lịch đang dời), lấy khung sớm nhất trong các ca.
- Bệnh nhân không được có lịch khác (chưa hủy, chưa `KHONG_DEN`) vào đúng khung mới: nếu có thì 409 `Bệnh nhân đã có một lịch khám khác vào đúng giờ này.` (kiểm tra bằng câu đếm trước khi lưu, đừng chờ lỗi của MySQL).
- Có khung: `gio_kham` = khung mới, `gio_den` = giờ hiện tại, `DA_DEN`, cấp số mới. Khung cũ tự nhả chỗ vì lịch không còn ở khung cũ.
- Hết khung còn chỗ (hoặc bác sĩ không còn ca hôm nay): 409 `{ message: 'Bác sĩ này hôm nay đã hết chỗ.', options: { otherDay: true, suggestions: [{ doctorId, fullName, freeSpots }] } }`.
  `suggestions` là các bác sĩ **ACTIVE cùng chuyên khoa**, có ca `LAM` hôm nay và còn chỗ từ giờ hiện tại (`freeSpots` = tổng số chỗ trống của các khung còn dùng được). Viết thành **một hàm private dùng chung** trong `le-tan.service.ts` (`goiYBacSiCungChuyenKhoa`), vì bước 05b dùng lại.
- Trả `{ id, doctorId, time, queueNo, status, priorityTime }`.

### POST /reception/appointments/:id/no-show
`DA_DAT` → `KHONG_DEN`.
- Chỉ hôm nay và đã quá giờ hẹn **30 phút** trở lên (`gio_hien_tai - gio_kham >= 30`). Chưa tới mốc thì 400 `Chưa quá 30 phút so với giờ hẹn, chưa thể báo không đến.`
- Cập nhật có điều kiện (`WHERE id = ? AND trang_thai = 'DA_DAT'`); không có dòng nào đổi thì 400 `Lịch hẹn này không ở trạng thái "Đã đặt".`
- `KHONG_DEN` không tính vào 3 người của khung (câu đếm chỗ ở `lich-hen.service.ts` và `bac-si.service.ts` đã loại `KHONG_DEN`; chỉ kiểm tra lại, không cần sửa nếu đã đúng).
- Trả `{ id, status }`.

### POST /reception/appointments/:id/reissue-number
Cấp số mới cho bệnh nhân đã có số nhưng bị bỏ lượt (đi ra ngoài khi được gọi).
- Chỉ `DA_DEN` của hôm nay, khác thì 400 `Chỉ cấp số mới cho bệnh nhân đã đến và đang chờ.`
- `so_thu_tu` = (số lớn nhất của ngày) + 1, `gio_den` = giờ hiện tại. Bệnh nhân bị xếp lùi vì `priorityTime` tăng.
- Trả `{ id, queueNo, arrivedAt, priorityTime }`.

## Test cần viết (Vitest, không cần MySQL, theo kiểu `dat-lich.spec.ts`: repository giả lưu trong bộ nhớ)
File `backend/test/le-tan.spec.ts`. Dùng `GIO_GIA_LAP` giả để cố định giờ.
- `today`: chỉ trả lịch của hôm nay, có `priorityTime` đúng; lọc theo `doctorId`.
- `arrive`: đến sớm vẫn cấp số; số cấp lần lượt 1, 2, 3 trong cùng ngày; ngày hôm sau bắt đầu lại từ 1; đến trễ 10 phút nhận số lớn hơn người đến đúng giờ; trễ 31 phút bị 409 `DEN_TRE` và lịch không đổi; bấm lần hai bị 400, không cấp số mới; lịch ngày khác bị 400.
- Ví dụ 4 người (A hẹn 9:30 đến 8:00; B hẹn 8:30 đến 8:20; C hẹn 8:30 đến 9:10; D hẹn 9:00 đến 8:50): `priorityTime` đúng và thứ tự gọi B, D, C, A (dùng `sapXepHangDoi` có sẵn).
- `move-late`: giữ nguyên `bacSiId`, sửa chính lịch cũ (không thêm lịch mới), khung cũ nhả chỗ; khung đang diễn ra đã đủ 3 thì sang khung kế tiếp còn chỗ; hết chỗ thì 409 kèm `suggestions` cùng chuyên khoa và **không đổi bác sĩ**; bệnh nhân chưa trễ quá 30 phút thì 400.
- `no-show`: chưa đủ 30 phút bị 400; đủ thì `KHONG_DEN` và nhả chỗ (người khác đặt được khung đó); bấm lần hai bị 400.
- `reissue-number`: bệnh nhân bị đẩy xuống cuối hàng, số mới lớn nhất ngày; lịch không phải `DA_DEN` bị 400.
- Gọi bằng tài khoản không phải `LE_TAN` thì 403 (kiểm tra `@Roles`, nếu các test cũ có cách kiểm tra guard thì làm theo).

Cuối cùng chạy `npm run build`, `npm run lint`, `npm run test` và báo kết quả thật. Viết 5–10 dòng tiếng Việt đơn giản: đã làm gì, file nào, cách chạy thử, chỗ nào chưa chắc.
