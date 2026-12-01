# Bước 5c – Lễ tân: hoàn tác "đã đến" và hủy lượt khám (backend)

Làm SAU bước 8c (hoặc lúc nào backend build, lint, test xanh cũng được, phần này chỉ đụng backend). **Chỉ làm 5c, xong thì dừng.** Chỉ làm **backend**, giao diện (hai nút trên trang lễ tân) để bước 09.

Đọc `AGENTS.md` trước. Làm trong module lễ tân đã có (đọc tên thư mục thật trong `backend/src/`, thường là `le-tan/`), cùng `@Controller('reception')` và `@Roles('LE_TAN')` như các endpoint `arrive`, `move-late`, `no-show`, `reissue-number` (xem cách viết ở đó và làm giống). Bảng và cột theo `database/schema.sql`. Câu báo lỗi tiếng Việt đúng chữ dưới đây. Lỗi trả `{ "message": "..." }`. Đọc ít file nhất có thể.

## Vì sao cần
Lễ tân bấm "Đã đến" nhầm thì bệnh nhân bị cấp số và vào hàng chờ của bác sĩ ngay, mà bệnh nhân không tự hủy được (đổi và hủy chỉ cho lịch "Đã đặt"). Cần cho lễ tân sửa, nhưng **chỉ khi bác sĩ chưa khám xong**.

## 1. POST /reception/appointments/:id/undo-arrival (hoàn tác "đã đến")
Chỉ cho lịch **đặt trước** (không phải vãng lai), của **hôm nay** (theo `ThoiGianService`), đang `DA_DEN`.
- Đưa về `DA_DAT`, **xóa số thứ tự** (`NULL`) và **xóa giờ đến** (`NULL`) để lần "Đã đến" sau cấp số mới. Số cũ không dùng lại (nhảy số là bình thường).
- Cập nhật **có điều kiện** (`WHERE id = ? AND trang_thai = 'DA_DEN'`) trong transaction, khóa dòng theo đúng thứ tự khóa của các thao tác lễ tân hiện có (khóa `bac_si` trước rồi `lich_hen`). Không có dòng nào đổi thì báo lỗi bên dưới (ví dụ bác sĩ vừa bấm "Hoàn tất khám" cùng lúc).
- Lỗi, đúng chữ: không có lịch thì 404 `Không tìm thấy lịch hẹn.`; lịch không phải hôm nay thì 400 `Chỉ hoàn tác được lịch của hôm nay.`; lịch vãng lai thì 400 `Khám vãng lai không hoàn tác được, hãy chọn "Hủy lượt khám".`; không còn ở `DA_DEN` (đã khám, đã hủy, chưa đến...) thì 400 `Chỉ hoàn tác được lịch đã đến và chưa khám.`
- Trả cùng kiểu với `move-late`/`no-show` hiện có (có `id` và trạng thái mới).

## 2. POST /reception/appointments/:id/cancel-visit (hủy lượt khám)
Cho bệnh nhân **đã đến nhưng bỏ về**, hoặc **vãng lai đăng ký nhầm**: lịch `DA_DEN` của hôm nay (cả đặt trước lẫn vãng lai).
- Đưa về `DA_HUY`. **Giữ nguyên số thứ tự và giờ đến** (không tái sử dụng số). Lịch `DA_HUY` không tính vào 3 chỗ của khung giờ và không còn trong hàng chờ bác sĩ (kiểm tra `GET /doctor/queue` và `GET /reception/today` đã xử lý đúng trạng thái này).
- Cùng cách khóa và cập nhật có điều kiện như mục 1.
- Lỗi, đúng chữ: không có lịch thì 404 `Không tìm thấy lịch hẹn.`; không phải hôm nay thì 400 `Chỉ hủy được lượt khám của hôm nay.`; không còn ở `DA_DEN` thì 400 `Chỉ hủy được lượt khám đã đến và chưa khám.`
- Không tạo thông báo cho bệnh nhân (bệnh nhân đang có mặt tại phòng khám).

## 3. Kiểm tra liên quan (chỉ sửa nếu thiếu, báo lại kết quả)
- Sau khi hoàn tác, lịch xuất hiện lại ở "lịch hôm nay" của lễ tân là "Đã đặt", và bấm "Đã đến" lần nữa cấp **số mới** (lớn hơn mọi số đã cấp trong ngày).
- Sau khi hoàn tác, bệnh nhân lại đổi hoặc hủy lịch được (`GET /appointments/mine` thấy "Đã đặt").
- Nếu cột số thứ tự có ràng buộc duy nhất theo ngày thì hoàn tác (đặt `NULL`) không được vi phạm.

## Test cần viết (Vitest, repository giả, thêm vào file test lễ tân hiện có hoặc file mới `le-tan-hoan-tac.spec.ts`)
- Hoàn tác thành công: về `DA_DAT`, số và giờ đến thành `NULL`; "Đã đến" lại cấp số mới lớn hơn.
- Hoàn tác bị từ chối: vãng lai, lịch ngày khác, lịch `DA_DAT`, `DA_KHAM`, `DA_HUY` (đúng câu).
- Hủy lượt thành công cho cả đặt trước và vãng lai; giữ số thứ tự; hết tính vào 3 chỗ của khung giờ.
- Hủy bị từ chối: ngày khác, `DA_DAT`, `DA_KHAM`, `DA_HUY` (đúng câu).
- Bác sĩ đã hoàn tất khám (`DA_KHAM`) thì cả hai thao tác bị 400.
- Gọi hai lần liên tiếp: lần hai bị 400, không đổi dữ liệu.
- Sai vai trò (bệnh nhân, bác sĩ gọi) thì 403.

Cuối cùng chạy `npm run build`, `npm run lint`, `npm run test` trong `backend/` và báo kết quả thật. Viết 5–10 dòng tiếng Việt đơn giản: đã làm gì, file nào, cách thử bằng PowerShell, chỗ nào chưa chắc.
