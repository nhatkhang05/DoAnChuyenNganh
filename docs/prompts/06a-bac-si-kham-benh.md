# Bước 6a – Bác sĩ: hàng chờ khám, kết thúc khám (bệnh án + đơn thuốc + hóa đơn), sửa bệnh án

Làm SAU bước 5b (build, lint, test đều xanh). **Chỉ làm 06a, xong thì dừng.** Phần dược sĩ, thu ngân, lịch sử khám của bệnh nhân nằm ở `06b`. File cũ `docs/prompts/06-kham-thuoc-tien.md` được 06a và 06b thay thế, đừng chạy file cũ.

Đọc `AGENTS.md` trước (đặc biệt mục "Quy tắc nghiệp vụ cốt lõi" số 4 và 5). Luật gốc nằm ở `frontend/src/store/domain/clinical.ts` (đọc file này, **câu báo lỗi tiếng Việt trong đó trả lại đúng chữ**). Bảng lấy theo `database/schema.sql`: `phieu_kham`, `don_thuoc`, `chi_tiet_don_thuoc`, `hoa_don`, `thuoc`. Đặt tên tiếng Việt không dấu trong code; API và JSON dùng tiếng Anh; mọi đường dẫn bắt đầu bằng `/api`; lỗi trả `{ "message": "câu tiếng Việt" }`.

Đọc ít file nhất có thể. Dùng lại, **không viết lại**: `backend/src/dung-chung/quy-tac-lich.ts` (`sapXepHangDoi`, `gioUuTien`, `gioSangPhut`), `ThoiGianService` (`homNay()`, `bayGio()`, `gioHienTai()`; không dùng `new Date()` trực tiếp để lấy giờ hiện tại). Kiểm tra các entity `PhieuKham`, `DonThuoc`, `ChiTietDonThuoc`, `HoaDon`, `Thuoc` đã có chưa; thiếu hoặc lệch cột so với `schema.sql` thì sửa entity, **không sửa schema.sql**.

## Cấu trúc
- Module mới `backend/src/kham-benh/`: `kham-benh.module.ts`, `kham-benh.controller.ts`, `kham-benh.service.ts`, `kham-benh.dto.ts`. Đăng ký vào `AppModule`.
- Controller: `@Controller('doctor')` và `@Roles('BAC_SI')` cho cả controller (làm giống `le-tan.controller.ts`).
- File mới `backend/src/dung-chung/quy-tac-tai-kham.ts` (hàm thuần, xem mục 5).
- Mọi endpoint bắt đầu bằng việc tìm hồ sơ bác sĩ của tài khoản đang đăng nhập (`bac_si.tai_khoan_id = người dùng`). Không có thì 403 `Tài khoản này chưa được gắn với hồ sơ bác sĩ.` Bác sĩ **chỉ thấy và chỉ sửa được lịch của chính mình**.

## Quy tắc chung (bắt buộc)
1. **Thứ tự khóa**: các endpoint ở bước này chỉ cần khóa dòng `lich_hen` (`pessimistic_write`), không khóa dòng `bac_si`. Việc khóa dòng bác sĩ chỉ dành cho luồng đặt chỗ, ở đây không đụng tới.
2. Kiểm tra lại **trạng thái lịch hẹn sau khi đã khóa** (người khác có thể vừa đổi).
3. Mọi lần ghi nhiều bảng làm trong **một transaction**: lỗi giữa chừng thì không được còn dòng nào ghi dở.
4. Giá khám và giá thuốc **chụp lại lúc khám** (`hoa_don.tien_kham`, `chi_tiet_don_thuoc.don_gia`). Đổi giá sau đó không được ảnh hưởng hóa đơn cũ.
5. Ngày dạng `YYYY-MM-DD`, giờ dạng `HH:MM`, giống các API trước.

## 1. GET /doctor/queue – hàng chờ khám hôm nay
Các lịch của bác sĩ này, ngày hôm nay, trạng thái `DA_DEN`, sắp bằng `sapXepHangDoi` (giờ ưu tiên, rồi giờ đến, rồi số thứ tự). Phần tử đầu là người **nên gọi tiếp theo**, nhưng bác sĩ vẫn là người quyết định gọi ai, nên API không bắt buộc đúng thứ tự.
Mỗi dòng: `{ id, queueNo, patient: { id, fullName, phone, birthYear, gender }, time, arrivedAt, priorityTime, waiting, reason, walkIn, lastVisit }`.
- `time` = `gio_kham`, `arrivedAt` = `gio_den`, `priorityTime` tính bằng `gioUuTien`.
- `waiting` = `true` nếu `priorityTime` lớn hơn giờ hiện tại (bệnh nhân đến sớm, chưa tới giờ hẹn). Giao diện dùng để ghi chú "đến sớm, chưa tới giờ hẹn".
- `walkIn` = `loai_dat = VANG_LAI`.
- `lastVisit` = lần khám xong gần nhất của bệnh nhân đó (lịch `DA_KHAM` có `phieu_kham`, của bất kỳ bác sĩ nào, trước hôm nay): `{ date, doctorName, specialty, diagnosis }`, chưa có thì `null`. Lấy cho cả hàng chờ bằng **một** truy vấn (không hỏi từng người một).

## 2. GET /doctor/medicines – danh mục thuốc để kê
Thuốc còn bán (`con_ban = true`), sắp theo tên: `[{ id, name, unit, price }]`.

## 3. POST /doctor/appointments/:id/finish – kết thúc khám
Body: `{ symptom, diagnosis, recheck?, lines? }`. `recheck` là `none | 1w | 2w | 1m` (mặc định `none`). `lines` là `[{ medicineId, qty, usage? }]`, có thể rỗng hoặc không gửi (không kê thuốc), tối đa 30 dòng. `usage` là cách dùng, tối đa 255 ký tự.

Kiểm tra đầu vào, **đúng chữ trong `clinical.ts`**:
- `symptom` trống (sau khi bỏ khoảng trắng đầu cuối) thì 400 `Vui lòng nhập triệu chứng.`; `diagnosis` trống thì 400 `Vui lòng nhập chẩn đoán / kết quả khám.`
- Mỗi ô dài quá 2000 ký tự thì 400 `Nội dung quá dài (tối đa 2000 ký tự mỗi ô).`
- `recheck` ngoài danh sách thì 400 `Lựa chọn tái khám không hợp lệ.`
- Thuốc không có trong danh mục thì 400 `Có thuốc không còn trong danh mục.`; thuốc `con_ban = false` thì 400 `Thuốc "<tên>" đã ngừng bán, không kê được.`
- `qty` không phải số nguyên từ 1 đến 99 thì 400 `Số lượng thuốc "<tên>" phải từ 1 đến 99.`
- Một thuốc xuất hiện 2 lần thì 400 `Thuốc "<tên>" bị kê 2 lần. Hãy gộp thành 1 dòng.`

Trong transaction:
1. Khóa dòng lịch hẹn. Không có hoặc `bac_si_id` không phải bác sĩ này thì 404 `Không tìm thấy bệnh nhân này trong danh sách khám của bạn.`
2. Lịch không ở `DA_DEN` thì 400 `Chỉ kết thúc khám được cho bệnh nhân đang chờ khám.` Lịch không phải của hôm nay thì 400 `Chỉ khám được bệnh nhân của hôm nay.`
3. Đã có `phieu_kham` cho lịch này thì 409 `Lượt khám này đã có hóa đơn.` Gặp `ER_DUP_ENTRY` (bấm hai lần cùng lúc) thì cũng 409 cùng câu đó.
4. Tạo `phieu_kham` (`trieu_chung`, `chan_doan`, `ngay_tai_kham` tính bằng hàm ở mục 5; `ket_qua_kham` để `NULL`).
5. Có thuốc thì tạo `don_thuoc` (`CHO_XU_LY`, `tong_tien_thuoc = 0`) và `chi_tiet_don_thuoc` (`don_gia` = giá thuốc **lúc này**, `cach_dung` = `usage`).
6. Tạo `hoa_don`: `tien_kham` = `bac_si.gia_kham` lúc này, `tien_thuoc = 0`, `tong_tien = tien_kham` (ràng buộc `chk_hd_tong` bắt buộc `tong = khám + thuốc`), `CHO_THANH_TOAN`, tiền mặt. Có đơn thuốc thì dược sĩ sẽ tính tiền thuốc sau (06b). Không có đơn thuốc thì thu ngân thu luôn.
7. Đổi lịch hẹn sang `DA_KHAM`.
- Trả `{ appointmentId, recordId, status: 'DA_KHAM', prescriptionId, invoiceId, visitFee, recheckDate }` (`prescriptionId` là `null` nếu không kê thuốc).

## 4. GET /doctor/done và PATCH /doctor/appointments/:id/record
**GET /doctor/done?date=&q=**: lịch `DA_KHAM` của bác sĩ này. `date` mặc định hôm nay. `q` (nếu có, ít nhất 2 ký tự) tìm theo họ tên hoặc số điện thoại bệnh nhân (chứa chuỗi). Sắp theo `queueNo`, rồi `id`. Mỗi dòng: `{ id, queueNo, patient: { id, fullName, phone }, date, time, symptom, diagnosis, recheck, recheckDate, lines: [{ medicineId, name, unit, qty, usage }], canEdit }`. `canEdit` = `true` nếu ngày khám là hôm nay. `recheck` suy ngược từ ngày tái khám bằng hàm ở mục 5.

**PATCH /doctor/appointments/:id/record**: body `{ symptom, diagnosis, recheck }`, kiểm tra như `finish`.
- Khóa dòng lịch hẹn rồi kiểm tra: lịch không phải của bác sĩ này thì 404 (cùng câu ở mục 3); lịch không ở `DA_KHAM` thì 400 `Chỉ sửa được bệnh án của bệnh nhân đã khám xong.`; ngày khám không phải hôm nay thì 400 `Chỉ sửa được bệnh án trong ngày khám.`
- Chỉ sửa `trieu_chung`, `chan_doan`, `ngay_tai_kham`. **Không** sửa đơn thuốc và hóa đơn (tiền đã chuyển đi).
- Trả `{ appointmentId, symptom, diagnosis, recheck, recheckDate }`.

## 5. Hàm thuần `quy-tac-tai-kham.ts`
- `tinhNgayTaiKham(ngayKham: string, lua_chon): string | null`: `none` → `null`; `1w` → +7 ngày; `2w` → +14 ngày; `1m` → cùng ngày của tháng sau, nếu tháng sau không có ngày đó thì lấy ngày cuối tháng (31/01 → 28/02, năm nhuận 29/02). Tính bằng giờ UTC như `ngayDatToiDa`.
- `layLuaChonTaiKham(ngayKham, ngayTaiKham): lua_chon`: `null` → `none`; khớp một trong ba mốc trên thì trả mốc đó; không khớp thì `none`.
- Viết chú thích đầu hàm bằng tiếng Việt đơn giản.

## Test cần viết (Vitest, không cần MySQL, theo kiểu `le-tan.spec.ts`: repository giả lưu trong bộ nhớ)
File `backend/test/quy-tac-tai-kham.spec.ts`: `2026-12-10` với `1w`, `2w`, `1m`, `none` ra `2026-12-17`, `2026-12-24`, `2027-01-10`, `null`; `2026-01-31` + `1m` = `2026-02-28`; `2028-01-31` + `1m` = `2028-02-29`; `layLuaChonTaiKham` suy ngược đúng cả bốn lựa chọn.
File `backend/test/kham-benh.spec.ts`:
- `queue`: chỉ trả lịch `DA_DEN` của hôm nay của bác sĩ đó; thứ tự ví dụ 4 người (A hẹn 9:30 đến 8:00; B hẹn 8:30 đến 8:20; C hẹn 8:30 đến 9:10; D hẹn 9:00 đến 8:50) ra B, D, C, A; `waiting` đúng theo giờ hiện tại giả; `lastVisit` đúng; bác sĩ A không thấy bệnh nhân của bác sĩ B.
- `finish` có thuốc: tạo đủ `phieu_kham`, `don_thuoc` (`CHO_XU_LY`), `chi_tiet_don_thuoc` (`don_gia` đúng), `hoa_don` (`tien_kham` = giá bác sĩ, `tien_thuoc = 0`, `tong_tien = tien_kham`), lịch thành `DA_KHAM`.
- `finish` không thuốc: không có `don_thuoc`, `prescriptionId` là `null`, hóa đơn vẫn tạo.
- `finish` lỗi: triệu chứng trống; chẩn đoán trống; thuốc ngừng bán; `qty` 0 và 100; kê trùng thuốc; lịch đang `DA_DAT` (chưa đến); lịch của bác sĩ khác (404); bấm lần hai (không tạo thêm `phieu_kham`, 409); lỗi giữa chừng thì không còn dòng ghi dở.
- Đổi giá thuốc và giá khám sau khi kê: `don_gia` và `tien_kham` đã ghi **không đổi**.
- `record`: sửa được trong ngày bởi đúng bác sĩ; ngày khác bị 400; bác sĩ khác bị 404; lịch chưa khám xong bị 400; đơn thuốc và hóa đơn không bị đổi.
- `done`: lọc theo `q` và `date`; `canEdit` đúng.
- Gọi bằng tài khoản không phải `BAC_SI` thì 403 (làm theo cách `le-tan.spec.ts` đã kiểm tra guard).

Cuối cùng chạy `npm run build`, `npm run lint`, `npm run test` và báo kết quả thật. Viết 5–10 dòng tiếng Việt đơn giản: đã làm gì, file nào, cách chạy thử, chỗ nào chưa chắc. Nếu chưa có tài khoản mẫu bác sĩ trong dữ liệu mẫu thì chỉ báo lại, đừng tự tạo.
