# Bước 5b – Lễ tân: khám vãng lai, hồ sơ bệnh nhân, danh sách báo khi bác sĩ nghỉ

Làm SAU bước 5a (build, lint, test đều xanh). **Chỉ làm 05b, xong thì dừng.**
Đọc `AGENTS.md` và `docs/prompts/05a-le-tan-den-kham.md` (quy tắc chung ở đó vẫn áp dụng: thứ tự khóa bác sĩ trước rồi lịch sau, cách cấp số thứ tự, `priorityTime`, không tự đổi bác sĩ). Dùng lại module `backend/src/le-tan/` và hàm private `goiYBacSiCungChuyenKhoa` đã viết ở 05a. Không viết lại các hàm trong `quy-tac-lich.ts`.

## 1. POST /reception/walk-ins
Body: `{ fullName, phone, birthYear?, gender?, doctorId, reason? }`. Khám vãng lai (`loai_dat = VANG_LAI`). Lễ tân hỏi bệnh nhân muốn bác sĩ nào và chọn **đúng bác sĩ đó**.
- Kiểm tra đầu vào: `phone` đúng 10 số bắt đầu bằng 0; `fullName` bỏ khoảng trắng thừa ở đầu, cuối và giữa, ít nhất 2 ký tự; `birthYear` từ 1900 đến năm hiện tại; `gender` là `NAM` hoặc `NU`; `reason` tối đa 255 ký tự.
- **Hồ sơ**: tìm theo **đúng họ tên + số điện thoại** (UNIQUE `uq_bn_ten_sdt`). Chưa có thì tạo hồ sơ mới không có tài khoản (`taiKhoanId = null`). Hai người cùng lúc tạo trùng hồ sơ (`ER_DUP_ENTRY`) thì đọc lại hồ sơ đã có. Mẹ và con dùng chung số nhưng khác tên là 2 hồ sơ.
- Trong transaction: khóa bác sĩ trước. Bác sĩ phải tồn tại, không bị khóa, và hôm nay có ca `LAM`.
- Nếu hồ sơ đó đã có lịch hôm nay chưa khám xong (`DA_DAT`, `DA_DEN`, `DANG_KHAM`):
  - đang `DA_DAT` **với đúng bác sĩ này** thì xử lý giống `arrive` ở 05a (chuyển `DA_DEN`, ghi giờ đến, cấp số), không tạo thêm lịch;
  - các trường hợp còn lại: 409 `Bệnh nhân này đã có lịch khám hôm nay, hãy xem trong danh sách lịch hẹn.`
- **Chọn khung giờ**: với mỗi ca `LAM` hôm nay gọi `chonKhungGanNhat(khung, gioHienTai, thoiLuongPhut)`, lấy khung sớm nhất (khung đang diễn ra hoặc khung kế tiếp còn chỗ, không chen vào khung đã đủ 3). Gán `gio_kham` = khung đó, `gio_den` = giờ hiện tại, `DA_DEN`, cấp số thứ tự.
- Bác sĩ hôm nay không có ca hoặc hết chỗ: 409 `{ message: 'Bác sĩ này hôm nay đã hết chỗ.', options: { otherDay: true, suggestions: [...] } }` bằng hàm `goiYBacSiCungChuyenKhoa`. **Chỉ gợi ý**, không tự đăng ký sang bác sĩ khác. Lễ tân hỏi bệnh nhân rồi gọi lại endpoint này với `doctorId` họ chọn.
- Trả `{ id, patientId, queueNo, time, status, priorityTime }`.

## 2. GET /reception/patients?q=
Tìm hồ sơ theo họ tên (chứa chuỗi) hoặc số điện thoại (chứa chuỗi), tối đa 20 dòng, `q` ít nhất 2 ký tự. Trả `[{ id, fullName, phone, birthYear, gender, hasAccount }]`.

## 3. PATCH /reception/patients/:id
Sửa `fullName`, `phone`, `birthYear`, `gender` (chỉ trường nào có gửi lên mới sửa, kiểm tra giống mục 1). Trùng họ tên + số điện thoại với hồ sơ khác thì 409 `Đã có hồ sơ khác trùng họ tên và số điện thoại.` Hồ sơ có tài khoản thì đồng bộ họ tên sang `tai_khoan.ho_ten`, làm trong **một transaction**. Không tìm thấy thì 404.

## 4. PATCH /reception/appointments/:id
Body: `{ doctorId?, reason? }`. Sửa lượt khám **chưa khám xong** (`DA_DAT` hoặc `DA_DEN` của hôm nay trở đi), trạng thái khác thì 400 `Chỉ sửa được lượt khám chưa khám xong.`
- Chỉ đổi `reason` thì sửa luôn.
- Đổi `doctorId` (theo yêu cầu của bệnh nhân, không phải tự đổi): khóa bác sĩ **mới** trước, rồi khóa lịch; bác sĩ mới phải ACTIVE, có ca `LAM` chứa đúng `gio_kham` của lịch, còn chỗ (dưới 3 người, không tính lịch đang sửa), bệnh nhân không bị trùng giờ. Không đạt thì 409 `Bác sĩ này không còn chỗ ở khung giờ này.` Giữ nguyên số thứ tự và giờ đến.

## 5. GET /reception/leave-cancellations?from=&to=
Danh sách các lịch bị **hủy vì bác sĩ nghỉ** để lễ tân báo bệnh nhân (các lịch này có `ly_do_huy` bắt đầu bằng `Bác sĩ nghỉ`, do `baoNghiCa` đã đặt).
- `from` mặc định hôm nay, `to` mặc định `from` + 7 ngày; tối đa 31 ngày, định dạng sai thì 400.
- Mỗi dòng: `{ appointmentId, date, time, doctorId, doctorName, specialty, patient: { id, fullName, phone }, hasAccount, walkIn, queueNo, reason, suggestions }`. `reason` là `ly_do_huy`. `hasAccount` là `true` nếu hồ sơ có tài khoản (người đó đã nhận thông báo trong ứng dụng). `suggestions` là các bác sĩ ACTIVE cùng chuyên khoa còn ca `LAM` trong ngày đó (tên và `doctorId`).
- Sắp theo `date`, `time`. Không có thì trả mảng rỗng.
- Cách dùng thực tế: người **không có tài khoản** (`hasAccount = false`) thì lễ tân gọi điện. Bệnh nhân vãng lai đang ở phòng khám thì lễ tân nói trực tiếp, bệnh nhân tự chọn bác sĩ khác cùng chuyên khoa, rồi lễ tân đăng ký lại bằng `POST /reception/walk-ins`. Hệ thống không tự xếp sang bác sĩ khác.

## 6. Việc nhỏ ở `backend/src/lich-hen/lich-hen.service.ts` – hàm `doiLich`
Hiện bệnh nhân vẫn đổi được lịch `DA_DAT` của một ngày đã qua. Thêm kiểm tra giống `huyLich`: nếu `lichCu.ngayKham < homNay` thì 400 `Lịch hẹn này đã qua ngày, không thể đổi.` (kiểm tra cả bên trong transaction sau khi khóa lịch). Thêm 1 test vào `backend/test/dat-lich.spec.ts`.

## Test cần viết (Vitest, không cần MySQL)
File `backend/test/le-tan-vang-lai.spec.ts`:
- Vãng lai vào khung đã đủ 3 người thì xếp sang khung kế tiếp còn chỗ; bác sĩ không có ca hôm nay hoặc hết chỗ thì 409 kèm `suggestions` và không tạo lịch.
- Vãng lai trùng họ tên + số điện thoại thì dùng lại hồ sơ; mẹ và con cùng số khác tên là 2 hồ sơ; số điện thoại sai thì 400.
- Hồ sơ đang có lịch `DA_DAT` hôm nay với đúng bác sĩ: không tạo lịch thứ hai, chuyển `DA_DEN` và cấp số; khác bác sĩ thì 409.
- Cấp số cho 2 người cùng lúc không trùng.
- `PATCH patients`: trùng họ tên + số thì 409; hồ sơ có tài khoản thì họ tên bên `tai_khoan` đổi theo.
- `PATCH appointments`: đổi bác sĩ khi khung còn chỗ thì được, hết chỗ thì 409; lịch `DA_KHAM` thì 400.
- `leave-cancellations`: chỉ trả lịch `DA_HUY` có lý do bắt đầu bằng `Bác sĩ nghỉ` trong khoảng ngày; phân biệt `hasAccount` đúng; có `suggestions`.
- `doiLich` ngày đã qua bị 400.

Cuối cùng chạy `npm run build`, `npm run lint`, `npm run test` và báo kết quả thật. Viết 5–10 dòng tiếng Việt đơn giản: đã làm gì, file nào, cách chạy thử, chỗ nào chưa chắc.
