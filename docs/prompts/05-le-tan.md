# Bước 5 – Lễ tân

Luật: `frontend/src/store/domain/le-tan.ts` và các test "reception / walk-in". Chỉ vai trò LE_TAN.

Endpoint:
- `GET  /reception/today` – danh sách lịch trong ngày (kèm tên bệnh nhân, bác sĩ, trạng thái, số thứ tự, `gio_kham`, `gio_den`, `priorityTime`).
- `POST /reception/appointments/:id/arrive` – xác nhận đã đến: `DA_DAT` → `DA_DEN`, ghi `gio_den` = giờ hiện tại (`ThoiGianService.bayGio()`), cấp số thứ tự = (số lớn nhất của ngày đó) + 1 **trong transaction** (cả phòng khám, mỗi ngày từ 1). Trả số thứ tự **và** `priorityTime`. Chỉ xác nhận lịch của **hôm nay**; đã đến rồi thì báo lỗi, không cấp số lần 2.
  Đến sớm: vẫn cấp số ngay, bệnh nhân ngồi phòng chờ, **tới giờ hẹn mới được gọi** (xem giờ ưu tiên bên dưới).
  Đến trễ: số được cấp theo giờ đến nên tự nhiên xếp sau người đến đúng giờ, **không cần cấp lại số**. Nếu trễ **quá 30 phút** (`denTreQuaMuc`) thì trả 409 với `code: 'DEN_TRE'` và câu `Bệnh nhân đến trễ hơn 30 phút so với giờ hẹn. Hãy dời lịch hoặc báo không đến.`
- `POST /reception/appointments/:id/move-late` – **dời lịch cho người đến trễ quá 30 phút, GIỮ NGUYÊN BÁC SĨ** (bệnh nhân thích bác sĩ đó thì không tự đổi sang bác sĩ khác). Trong transaction: khóa dòng `bac_si`, dùng `chonKhungGanNhat` chọn khung đang diễn ra hoặc khung kế tiếp còn chỗ của đúng bác sĩ đó hôm nay (sinh từ ca `LAM`), **sửa chính lịch cũ** (không tạo lịch mới): `gio_kham` = khung mới, `gio_den` = bây giờ, `DA_DEN`, cấp số mới. Khung cũ tự nhả chỗ. Hết khung còn chỗ → 409 `Bác sĩ này hôm nay đã hết chỗ.` kèm `options`: `{ otherDay: true, suggestions: [{ doctorId, fullName, freeSpots }] }`. **`suggestions` chỉ là gợi ý để bệnh nhân tự chọn, backend không bao giờ tự đổi bác sĩ.**
- `POST /reception/appointments/:id/no-show` – `DA_DAT` → `KHONG_DEN`, chỉ khi hôm nay và đã quá giờ hẹn 30 phút. Chỗ trong khung được nhả (`KHONG_DEN` không tính vào 3 người; sửa câu đếm chỗ thành đếm các trạng thái khác `DA_HUY` và `KHONG_DEN`).
- `POST /reception/appointments/:id/reissue-number` – **cấp số mới** cho bệnh nhân đã có số nhưng bị bỏ lượt (ra ngoài khi gọi): chỉ khi `DA_DEN`, đặt `so_thu_tu` = (số lớn nhất của ngày) + 1 và `gio_den` = bây giờ, nên bệnh nhân bị xếp lùi xuống.
- `POST /reception/walk-ins` { fullName, phone, birthYear?, gender?, doctorId, reason } – khám vãng lai (`loai_dat = VANG_LAI`). Lễ tân hỏi bệnh nhân muốn bác sĩ nào và chọn **đúng bác sĩ đó**.
  Tìm hồ sơ theo **đúng họ tên + số điện thoại** (UNIQUE `ho_ten + so_dien_thoai` trong DB); chưa có thì tạo hồ sơ mới (không có tài khoản). Nếu hồ sơ đó đang có lịch `DA_DAT` hôm nay thì chuyển lịch đó thành `DA_DEN` thay vì tạo thêm.
  **Chọn khung giờ:** dùng `chonKhungGanNhat` (khung đang diễn ra hoặc kế tiếp còn chỗ của bác sĩ đó). Không xếp chen vào khung đủ 3. Gán `gio_kham` = khung đó, `gio_den` = bây giờ, `DA_DEN`, cấp số thứ tự.
  Bác sĩ hôm nay không có ca hoặc hết chỗ: 409 `Bác sĩ này hôm nay đã hết chỗ.` kèm `suggestions` (bác sĩ cùng chuyên khoa còn chỗ, chỉ để gợi ý).
  Trả số thứ tự, `time` (khung đã xếp) và `priorityTime`.
- `GET  /reception/patients?q=` – tìm hồ sơ theo tên hoặc số điện thoại.
- `PATCH /reception/patients/:id` – sửa hồ sơ (họ tên, số điện thoại, năm sinh, giới tính). Nếu hồ sơ có tài khoản thì đồng bộ họ tên sang `tai_khoan`.
- `PATCH /reception/appointments/:id` { doctorId, reason } – sửa thông tin lượt khám (chỉ khi chưa khám xong).

Chú ý: số điện thoại 10 số bắt đầu bằng 0 (`isValidPhone`), tên chuẩn hóa bỏ khoảng trắng thừa. Số thứ tự cấp song song không được trùng (UNIQUE `ngay_kham + so_thu_tu` bảo vệ lần cuối).
**Thứ tự gọi khám (giờ ưu tiên):** `priorityTime = GREATEST(gio_kham, gio_den)` (giờ hẹn hoặc giờ đến, lấy cái muộn hơn). Số thứ tự chỉ là vé, **không** quyết định thứ tự. **Các hàm luật đã viết sẵn và có test** ở `backend/src/dung-chung/quy-tac-lich.ts` (`sinhKhungGio`, `gioUuTien`, `sapXepHangDoi`, `denTreQuaMuc`, `chonKhungGanNhat`, `khungConDatDuoc`). **Dùng lại, không viết lại.**
Test thêm (dùng hàm có sẵn): đến trễ 10 phút nhận số mới lớn hơn người đến đúng giờ; trễ 31 phút bị 409 `DEN_TRE`; `move-late` giữ nguyên `bac_si_id`, sửa lịch cũ và khung cũ nhả chỗ; `no-show` nhả chỗ; `reissue-number` đẩy bệnh nhân xuống cuối. Ví dụ 4 người: A hẹn 9:30 đến 8:00; B hẹn 8:30 đến 8:20; C hẹn 8:30 đến 9:10; D hẹn 9:00 đến 8:50 → thứ tự đúng là B, D, C, A. Vãng lai vào khung đã đủ 3 thì được xếp sang khung kế tiếp còn chỗ; bác sĩ không có ca hôm nay thì bị từ chối kèm gợi ý. Cấp số 2 người cùng lúc không trùng; vãng lai trùng tên + số thì dùng lại hồ sơ; mẹ và con cùng số điện thoại khác tên là 2 hồ sơ.
