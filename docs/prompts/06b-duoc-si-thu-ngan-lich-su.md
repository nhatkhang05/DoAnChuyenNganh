# Bước 6b – Dược sĩ tính tiền thuốc, thu ngân thu tiền, dược sĩ giao thuốc, bệnh nhân xem lịch sử khám

Làm SAU bước 6a (build, lint, test đều xanh). **Chỉ làm 06b, xong thì dừng.**

Đọc `AGENTS.md` trước (mục "Quy tắc nghiệp vụ cốt lõi" số 4 và 5). Luật gốc ở `frontend/src/store/domain/pharmacy.ts` và `billing.ts` (đọc hai file này, **câu báo lỗi tiếng Việt trả lại đúng chữ**). Bảng theo `database/schema.sql`: `don_thuoc`, `chi_tiet_don_thuoc`, `hoa_don`, `phieu_kham`. Đặt tên tiếng Việt không dấu trong code; API và JSON dùng tiếng Anh; mọi đường dẫn bắt đầu bằng `/api`; lỗi trả `{ "message": "câu tiếng Việt" }`. Dùng `ThoiGianService` (`homNay()`, `bayGio()`) cho ngày giờ, không dùng `new Date()` trực tiếp.

## Cấu trúc
- Module mới `backend/src/duoc-si/` (`@Controller('pharmacy')`, `@Roles('DUOC_SI')`) và `backend/src/thu-ngan/` (`@Controller('cashier')`, `@Roles('THU_NGAN')`), mỗi module có đủ `*.module.ts`, `*.controller.ts`, `*.service.ts`, `*.dto.ts`. Đăng ký vào `AppModule`. Làm giống `le-tan`.
- Thêm `GET /appointments/history` vào module `lich-hen` có sẵn (mục 4).

## Trạng thái đơn thuốc (đọc kỹ)
Trong DB `don_thuoc.trang_thai` chỉ có `CHO_XU_LY`, `DA_TINH_TIEN`, `DA_GIAO`. Giao diện cần 4 trạng thái, nên backend **suy ra** `status` khi trả về:
- `CHO_XU_LY` → `new` (mới kê, chờ dược sĩ tính tiền).
- `DA_TINH_TIEN` và hóa đơn còn `CHO_THANH_TOAN` → `waitingPay` (chờ bệnh nhân đóng tiền).
- `DA_TINH_TIEN` và hóa đơn đã `DA_THANH_TOAN` → `paid` (đã đóng tiền, chờ giao thuốc).
- `DA_GIAO` → `delivered`.
Viết **một hàm dùng chung** `suyRaTrangThaiDon(trangThaiDon, daThanhToan)` trong `backend/src/dung-chung/` để 3 chỗ (dược sĩ, bệnh nhân, thu ngân) dùng chung, không chép 3 lần.
Đơn có thuốc mà dược sĩ chưa tính thì `drugFee = null` (hóa đơn lúc này có `tien_thuoc = 0` nhưng chưa được tính là tiền thuốc cuối cùng). Không có đơn thuốc thì `drugFee = 0`.

## Quy tắc chung (bắt buộc)
1. **Thứ tự khóa trong mọi hàm của 06b (tính tiền, thu tiền, giao thuốc): khóa dòng `hoa_don` TRƯỚC, rồi mới khóa dòng `don_thuoc`.** Ba luồng này cùng đụng cặp bảng đó, cùng thứ tự thì không bị kẹt chéo. Để tìm hóa đơn từ đơn thuốc: đọc `don_thuoc` (không khóa) lấy `phieu_kham_id`, khóa `hoa_don` theo `phieu_kham_id`, rồi khóa `don_thuoc`.
2. Sau khi khóa xong thì **kiểm tra lại trạng thái** trong transaction.
3. Mọi lần ghi nhiều bảng làm trong **một transaction**.
4. Chỉ thanh toán **tiền mặt**. Trong DB lưu `TIEN_MAT`, trong JSON gọi là `cash`.
5. **Mọi số tiền trả ra JSON phải là kiểu số (number), không phải chữ.** MySQL trả cột `DECIMAL` dạng chữ (`"50000"`), nên ở mọi chỗ trả `visitFee`, `drugFee`, `total`, `unitPrice`, `amount` phải ép bằng `Number(...)`, và `total = visitFee + drugFee` phải cộng số với số. Có test kiểm `typeof === 'number'` với dữ liệu giả trả về dạng chữ.

## 1. Dược sĩ (`/pharmacy`)
**GET /pharmacy/prescriptions?status=**: `status` là `pending` (mặc định) hoặc `delivered`.
- `pending`: mọi đơn chưa giao (`CHO_XU_LY`, `DA_TINH_TIEN`), **mọi ngày** (bệnh nhân chưa đóng tiền vẫn phải thấy). Sắp theo ngày khám, rồi số thứ tự.
- `delivered`: các đơn có `ngay_giao` là hôm nay.
- Mỗi dòng: `{ id, appointmentId, date, queueNo, patient: { id, fullName, phone }, doctorName, specialty, status, lines: [{ medicineId, name, unit, qty, usage, unitPrice, amount }], drugFee, visitFee, total, paid }`. `amount = qty × unitPrice` (theo `don_gia` đã chụp). `drugFee` là `null` khi `status = new`; còn lại là `tong_tien_thuoc`. `total` là `null` khi `drugFee = null`.

**POST /pharmacy/prescriptions/:id/compute**: tính tiền thuốc.
- Đơn không có thì 404 `Không tìm thấy đơn thuốc.` Đơn không ở `CHO_XU_LY` thì 400 `Đơn thuốc này đã được tính tiền rồi.` Hóa đơn không có thì 404 `Không tìm thấy hóa đơn của đơn thuốc này.` Hóa đơn đã thanh toán thì 400 `Hóa đơn này đã thanh toán.`
- `tien_thuoc = Σ so_luong × don_gia` (đọc từ `chi_tiet_don_thuoc`, **không** lấy giá hiện tại trong bảng `thuoc`). Cập nhật `don_thuoc` (`tong_tien_thuoc`, `DA_TINH_TIEN`, `duoc_si_id` = người đăng nhập, `ngay_tinh_tien` = giờ hiện tại) và `hoa_don` (`tien_thuoc`, `tong_tien = tien_kham + tien_thuoc`) **cùng một transaction**.
- Trả `{ id, status: 'waitingPay', drugFee, visitFee, total }`.

**POST /pharmacy/prescriptions/:id/deliver**: giao thuốc.
- Đơn không có thì 404 (như trên). Đã giao thì 400 `Đơn thuốc này đã giao rồi.` Chưa tính tiền hoặc hóa đơn chưa thanh toán thì 400 `Bệnh nhân chưa thanh toán nên chưa giao thuốc được.`
- Đủ điều kiện: `DA_GIAO`, `ngay_giao` = giờ hiện tại, `duoc_si_id` = người đăng nhập. Trả `{ id, status: 'delivered', deliveredAt }`.

## 2. Thu ngân (`/cashier`)
**GET /cashier/invoices?status=**: `status` là `pending` (mặc định) hoặc `paid`.
- `pending`: mọi hóa đơn `CHO_THANH_TOAN`, **mọi ngày**, sắp theo ngày khám rồi số thứ tự.
- `paid`: hóa đơn có `ngay_thanh_toan` là hôm nay, mới nhất trước.
- Mỗi dòng: `{ id, appointmentId, date, queueNo, patient: { id, fullName, phone }, doctorName, visitFee, drugFee, total, hasPrescription, prescriptionStatus, paid, method, paidAt, canPay }`. `drugFee` là `null` khi có đơn thuốc mà dược sĩ chưa tính; không có đơn thuốc thì `0`. `total` là `null` khi `drugFee = null`. `canPay = !paid && drugFee !== null`. `method` là `cash` hoặc `null`. `prescriptionStatus` là trạng thái suy ra ở trên hoặc `null` nếu không có đơn.

**POST /cashier/invoices/:id/pay**: body `{ method? }` (không gửi thì coi là `cash`).
- Hóa đơn không có thì 404 `Không tìm thấy hóa đơn.` Đã thanh toán thì 400 `Hóa đơn này đã thanh toán rồi.`
- Có đơn thuốc mà đơn còn `CHO_XU_LY` thì 400 `Dược sĩ chưa tính tiền thuốc nên chưa thu tiền được.`
- `method` khác `cash` (kể cả `transfer`, `card`) thì 400 `Hình thức thanh toán này chưa được hỗ trợ. Hiện chỉ thu tiền mặt.`
- Đủ điều kiện: `DA_THANH_TOAN`, `ngay_thanh_toan` = giờ hiện tại, `thu_ngan_id` = người đăng nhập, `hinh_thuc_thanh_toan = TIEN_MAT`. **Không đổi** `don_thuoc` (trạng thái "đã thanh toán" của đơn được suy ra từ hóa đơn).
- Trả `{ id, paid: true, method: 'cash', total, paidAt, hasPrescription }`.

## 3. Hai điều cần chắc chắn
- Thu ngân bấm "thu" hai lần cùng lúc thì chỉ một lần thành công (dòng khóa + kiểm tra lại trạng thái).
- Dược sĩ giao thuốc hai lần cùng lúc thì chỉ một lần thành công.

## 4. GET /appointments/history – lịch sử khám của bệnh nhân
Thêm vào `lich-hen.controller.ts`, **đặt trước** các route có `:id`, quyền `BENH_NHAN` (làm giống `mine`). Chỉ trả lịch `DA_KHAM` **của chính bệnh nhân đăng nhập** (theo hồ sơ gắn với tài khoản), mới nhất trước. Không đổi `GET /appointments/mine` và các endpoint cũ.
Mỗi dòng: `{ id, date, time, doctorName, specialty, symptom, diagnosis, recheckDate, lines: [{ name, unit, qty, usage }], prescriptionStatus, visitFee, drugFee, total, paid, method, paidAt }`. `prescriptionStatus` là trạng thái suy ra hoặc `null` nếu không kê thuốc; `drugFee` và `total` là `null` khi chờ dược sĩ tính; `paid` theo hóa đơn. Lấy bằng truy vấn gộp, không hỏi từng lịch một.

## Test cần viết (Vitest, không cần MySQL, repository giả như `le-tan.spec.ts`)
File `backend/test/duoc-si-thu-ngan.spec.ts`:
- **Chạy trọn luồng**: bác sĩ kết thúc khám có thuốc (dùng service 06a) → dược sĩ tính tiền → thu ngân thu → dược sĩ giao thuốc; ở mỗi bước `status` suy ra đúng `new` → `waitingPay` → `paid` → `delivered`.
- Tính tiền: `tien_thuoc` = tổng `so_luong × don_gia`; `tong_tien = tien_kham + tien_thuoc`; **đổi giá trong bảng `thuoc` sau khi kê thì tiền không đổi**; tính lần hai bị 400.
- Thu khi dược sĩ chưa tính bị 400; thu lần hai bị 400; `method` là `transfer` bị 400; hóa đơn không có đơn thuốc thì thu ngay được.
- Giao khi chưa thu bị 400; giao lần hai bị 400.
- Danh sách thu ngân: `canPay` đúng ở 3 trường hợp (chờ tính thuốc, đã tính chờ thu, không có thuốc); `pending` lấy cả ngày cũ, `paid` chỉ lấy hôm nay.
- Danh sách dược sĩ: `pending` lấy cả ngày cũ, `delivered` chỉ lấy giao hôm nay.
- Hai lần thu cùng lúc: chỉ một lần thành công.
- Số tiền ra JSON luôn là kiểu số: cho repository giả trả `tien_kham: "50000"` (chữ) thì `total` ra `50000` (số), không ra `"500003000"`.
- Sai vai trò (bác sĩ gọi `/pharmacy`, dược sĩ gọi `/cashier`) thì 403.
File `backend/test/lich-su-kham.spec.ts`: bệnh nhân chỉ thấy lịch sử của **mình**, không thấy của người khác; chỉ có lịch `DA_KHAM`; `drugFee` là `null` khi chờ dược sĩ tính; mới nhất trước; `mine` không bị đổi.
Test hàm `suyRaTrangThaiDon` cho đủ 4 trường hợp.

Cuối cùng chạy `npm run build`, `npm run lint`, `npm run test` và báo kết quả thật. Viết 5–10 dòng tiếng Việt đơn giản: đã làm gì, file nào, cách chạy thử, chỗ nào chưa chắc. Nếu chưa có tài khoản mẫu dược sĩ hoặc thu ngân trong dữ liệu mẫu thì chỉ báo lại, đừng tự tạo.
