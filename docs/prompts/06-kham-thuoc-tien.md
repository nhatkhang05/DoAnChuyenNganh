# Bước 6 – Bác sĩ khám → dược sĩ tính tiền → thu ngân → giao thuốc

Luật: `frontend/src/store/domain/kham-benh.ts`, `duoc-si.ts`, `thanh-toan.ts` và test "full exam → pay → deliver flow".

Ánh xạ trạng thái (đọc kỹ):
- Lịch hẹn: `DA_DEN` → (bác sĩ kết thúc khám) → `DA_KHAM`.
- `don_thuoc.trang_thai`: `CHO_XU_LY` (mới kê) → `DA_TINH_TIEN` (dược sĩ đã tính, chờ thu) → `DA_GIAO`.
  Trạng thái "đã thanh toán" của đơn **suy ra từ hóa đơn** (`hoa_don.trang_thai = DA_THANH_TOAN` mà đơn chưa `DA_GIAO`).
- `hoa_don.tien_thuoc = 0` và đơn `CHO_XU_LY` nghĩa là **chưa tính** (thu ngân chưa được thu). Không có đơn thuốc thì hóa đơn có thể thu ngay.

Endpoint:
- Bác sĩ (BAC_SI, chỉ thấy bệnh nhân của chính mình):
  - `GET  /doctor/queue` – bệnh nhân hôm nay đang `DA_DEN`, sắp theo **giờ ưu tiên** (`GREATEST(gio_kham, gio_den)`, rồi `gio_den`, rồi `so_thu_tu`), mỗi dòng có `queueNo`, `time`, `arrivedAt`, `priorityTime`. Người đầu danh sách là "gợi ý gọi tiếp"; bác sĩ là người bấm gọi, hệ thống chỉ gợi ý thứ tự (dùng `sapXepHangDoi` ở `src/dung-chung/quy-tac-lich.ts`).
  - `GET  /doctor/done` – bệnh nhân đã khám (có tìm kiếm).
  - `POST /doctor/appointments/:id/finish` { symptom, diagnosis, recheck, lines: [{ medicineId, qty }] } – **1 transaction**: tạo `phieu_kham`; nếu có thuốc tạo `don_thuoc` + `chi_tiet_don_thuoc` (chụp `don_gia`); tạo `hoa_don` với `tien_kham = gia_kham` của bác sĩ lúc đó; đổi lịch sang `DA_KHAM`. Kiểm tra: triệu chứng và chẩn đoán bắt buộc, thuốc còn bán, số lượng 1..99, không kê trùng thuốc.
  - `PATCH /doctor/appointments/:id/record` – sửa bệnh án, chỉ trong ngày khám, chỉ bác sĩ đã khám.
- Dược sĩ (DUOC_SI):
  - `GET  /pharmacy/prescriptions` – đơn cần xử lý.
  - `POST /pharmacy/prescriptions/:id/compute` – tính `tien_thuoc = Σ so_luong × don_gia`, cập nhật hóa đơn (`tong_tien = tien_kham + tien_thuoc`), đơn → `DA_TINH_TIEN`.
  - `POST /pharmacy/prescriptions/:id/deliver` – chỉ khi hóa đơn đã thanh toán → `DA_GIAO`, ghi `ngay_giao`.
- Thu ngân (THU_NGAN):
  - `GET  /cashier/invoices` – hóa đơn chờ thu và đã thu hôm nay.
  - `POST /cashier/invoices/:id/pay` { method: 'TIEN_MAT' } – chỉ khi đã tính tiền thuốc (hoặc không có đơn); ghi `ngay_thanh_toan`, `thu_ngan_id`. Chỉ tiền mặt.
- Bệnh nhân: mở rộng `GET /appointments/mine` để thấy bệnh án, đơn thuốc, hóa đơn của mình (chỉ của mình).

Test Vitest: chạy trọn luồng khám → tính tiền → thu → giao; thu khi chưa tính tiền bị từ chối; giao khi chưa thu bị từ chối; đổi giá thuốc sau khi kê không làm đổi hóa đơn cũ; bác sĩ A không khám được bệnh nhân của bác sĩ B.
