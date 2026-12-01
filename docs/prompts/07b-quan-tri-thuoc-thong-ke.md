# Bước 7b – Quản trị viên: danh mục thuốc và thống kê (số liệu thật)

Làm SAU bước 7a (build, lint, test đều xanh). **Chỉ làm 07b, xong thì dừng.**

Đọc `AGENTS.md` trước. Luật gốc ở `frontend/src/store/domain/admin.ts` (hàm `saveMedicine`, `toggleMedicine`; **câu báo lỗi tiếng Việt trả lại đúng chữ**) và `frontend/src/pages/quan-tri/ThongKe.tsx` (các con số trang thống kê đang cần). Bảng theo `database/schema.sql`: `thuoc`, `hoa_don`, `phieu_kham`, `lich_hen`, `don_thuoc`, `bac_si`. Đặt tên tiếng Việt không dấu trong code; API và JSON dùng tiếng Anh; mọi đường dẫn bắt đầu bằng `/api`; lỗi trả `{ "message": "câu tiếng Việt" }`.
Đọc ít file nhất có thể. Thêm vào module `backend/src/quan-tri/` đã làm ở 7a. Controller `@Controller('admin')` và `@Roles('ADMIN')`. Dùng `ThoiGianService` (`homNay()`) cho ngày hiện tại, không dùng `new Date()` trực tiếp.

## Quy tắc chung
- Mọi số tiền trả ra JSON là **số** (kiểu number), ép bằng `Number(...)`.
- Tiền là số nguyên đồng (không chia nghìn hay triệu, giao diện tự đổi khi hiển thị).
- Đổi giá thuốc không được làm đổi đơn thuốc và hóa đơn cũ (giá đã chụp lúc kê).

## 1. Danh mục thuốc
- **GET /admin/medicines**: tất cả thuốc (cả ngừng bán), sắp theo tên: `[{ id, name, unit, price, active }]`.
- **POST /admin/medicines**: body `{ name, unit, price }`, tạo thuốc mới (`con_ban = true`). Trả dòng thuốc, mã 201.
- **PATCH /admin/medicines/:id**: body `{ name, unit, price }`, sửa thuốc. Không có thì 404 `Không tìm thấy thuốc.`
- **POST /admin/medicines/:id/toggle**: ngừng bán ↔ bán lại. Không có thì 404 `Không tìm thấy thuốc.` Trả `{ id, active }`. **Thuốc không xóa**, vì đơn cũ vẫn cần hiện đúng tên.
Kiểm tra cho POST và PATCH, đúng chữ trong `admin.ts`: `name` (bỏ khoảng trắng thừa đầu, cuối, giữa) trống thì 400 `Vui lòng nhập tên thuốc.`; `unit` trống thì 400 `Vui lòng nhập đơn vị tính (viên, hộp, chai...).`; `price` không phải số nguyên từ 1 đến 100.000.000 thì 400 `Giá thuốc phải là số nguyên lớn hơn 0.`; tên trùng với thuốc khác (không phân biệt hoa thường) thì 409 `Tên thuốc này đã có trong danh mục.` (gặp `ER_DUP_ENTRY` hoặc lỗi trùng tên của DB lúc lưu cũng trả 409 đúng câu đó). `name` tối đa 150 ký tự, `unit` tối đa 30, quá dài thì 400 kèm câu nói rõ trường nào.

## 2. GET /admin/stats?range=today|week|month
`range` mặc định `today`, giá trị khác thì 400 `Khoảng thống kê không hợp lệ.`
Khoảng ngày (tính từ `homNay()`, **mốc ngày làm bằng chuỗi `YYYY-MM-DD`**, không lệch múi giờ):
- `today`: từ hôm nay đến hôm nay.
- `week` ("7 ngày qua"): 7 ngày kết thúc hôm nay (hôm nay trừ 6 ngày đến hôm nay).
- `month` ("tháng này"): từ ngày 1 của tháng hiện tại đến hôm nay.
Trả:
```
{ range, from, to,
  revenue,
  cards: { booked, done, delivered },
  bars: [{ label, value }],
  status: { done, waiting, booked, cancelled, noShow },
  byDoctor: [{ doctorId, doctorName, visits, revenue }] }
```
- `revenue`: tổng `hoa_don.tong_tien` của hóa đơn `DA_THANH_TOAN` có `ngay_thanh_toan` nằm trong khoảng (từ 00:00:00 của `from` đến 23:59:59.999 của `to`, theo cách đã làm ở `thu-ngan.service.ts`). **Chỉ tính hóa đơn đã thu**, hóa đơn của ngày khác không lọt vào.
- `cards.booked`: số lịch hẹn có `ngay_kham` trong khoảng, trạng thái khác `DA_HUY`. `cards.done`: số lịch `DA_KHAM` có `ngay_kham` trong khoảng. `cards.delivered`: số `don_thuoc` `DA_GIAO` có `ngay_giao` trong khoảng.
- `status` (đếm lịch hẹn theo `ngay_kham` trong khoảng): `done` = `DA_KHAM`; `waiting` = `DA_DEN` và `DANG_KHAM`; `booked` = `DA_DAT`; `cancelled` = `DA_HUY`; `noShow` = `KHONG_DEN`.
- `byDoctor`: mỗi bác sĩ đang hoạt động, cộng bác sĩ đã bị khóa nhưng có lượt khám trong khoảng. `visits` = số lịch `DA_KHAM` của bác sĩ trong khoảng; `revenue` = tổng `tong_tien` của hóa đơn đã thu trong khoảng mà lượt khám thuộc bác sĩ đó. Sắp theo `visits` giảm dần, rồi tên.
- `bars` (cột biểu đồ doanh thu): `today` thì mỗi bác sĩ một cột (`label` là tên cuối của bác sĩ, `value` là `revenue` của bác sĩ đó, lấy từ `byDoctor`); `week` thì mỗi ngày một cột (`label` là `T2`, `T3`... `T7`, `CN` theo thứ trong tuần của ngày đó, 7 cột đủ cả ngày doanh thu bằng 0); `month` thì mỗi tuần của tháng một cột: ngày 1–7 là `Tuần 1`, 8–14 là `Tuần 2`, 15–21 là `Tuần 3`, 22 đến hết (hoặc đến hôm nay) là `Tuần 4`; chỉ hiện các tuần đã bắt đầu tính đến hôm nay.
- Không có dữ liệu thì mọi số là 0 và mảng vẫn có đủ cột.
**Cách viết**: tách phần tính khoảng ngày và chia cột ra các **hàm thuần** trong `backend/src/dung-chung/quy-tac-thong-ke.ts` (`khoangThongKe(range, homNay)`, `nhanThuTrongTuan(ngay)`, `chiaTuanTrongThang(tuNgay, denNgay)`), có chú thích tiếng Việt đơn giản. Phần truy vấn dùng `find()` lấy dữ liệu trong khoảng rồi gom trong code (dữ liệu phòng khám nhỏ), để test được bằng repository giả.

## 3. Dọn gọn code đã chép trùng (không đổi hành vi)
- Hàm `khoangNgay(ngay)` đang bị chép ở `duoc-si.service.ts` và `thu-ngan.service.ts`. Gom về `backend/src/dung-chung/` (có thể để chung file với `quy-tac-thong-ke.ts`) và cho 3 chỗ (hai service cũ và thống kê) dùng chung.
- Hàm `laNgayHopLe(ngay)` đang bị chép ở `kham-benh.service.ts` và `lich-hen.service.ts`. Gom về `backend/src/dung-chung/` và dùng chung.
- Chạy lại toàn bộ test sau khi gom, các test cũ phải vẫn xanh.

## Test cần viết (Vitest, không cần MySQL, repository giả)
File `backend/test/quan-tri-thuoc.spec.ts`: tạo, sửa, toggle thuốc; tên trống, đơn vị trống, giá 0, giá âm, giá thập phân, giá quá 100 triệu bị từ chối đúng câu; trùng tên (khác hoa thường, thừa khoảng trắng) bị 409; thuốc không tồn tại bị 404; danh sách có cả thuốc ngừng bán; sửa giá thuốc không đổi `don_gia` của đơn cũ; sai vai trò thì 403.
File `backend/test/quy-tac-thong-ke.spec.ts`: khoảng ngày của 3 `range` (ví dụ hôm nay `2026-11-30` ra `week` từ `2026-11-24`, `month` từ `2026-11-01`; ngày đầu tháng, đầu năm); nhãn `T2`...`CN` đúng thứ; chia tuần của tháng đúng (ngày 7 và 8, ngày 21 và 22, ngày 31).
File `backend/test/quan-tri-thong-ke.spec.ts`: hóa đơn thu hôm qua không tính vào `today` nhưng có trong `week`; hóa đơn chưa thu (`CHO_THANH_TOAN`) không tính; `delivered` đếm theo `ngay_giao`; `status` đếm đúng 5 nhóm; `byDoctor` có `visits` và `revenue` đúng, có cả bác sĩ 0 lượt; `bars` của `week` luôn đủ 7 cột; không có dữ liệu thì toàn số 0; tiền luôn là kiểu số khi DB trả chữ; `range` sai bị 400; sai vai trò thì 403.

Cuối cùng chạy `npm run build`, `npm run lint`, `npm run test` và báo kết quả thật. Viết 5–10 dòng tiếng Việt đơn giản: đã làm gì, file nào, cách chạy thử, chỗ nào chưa chắc.
