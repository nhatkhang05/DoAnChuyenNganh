# Bước 8c – Nối giao diện: lễ tân và bác sĩ

Làm SAU bước 8b. **Chỉ làm 8c, xong thì dừng.** Đọc `AGENTS.md` trước. Giao diện giữ nguyên, chỉ đổi nơi lấy dữ liệu. Dùng lại `src/api/client.ts`, `chuyen-doi.ts`, `useSession`. Đọc ít file nhất có thể. Tên trường và đường dẫn: đọc controller trong `backend/src/le-tan/` và `backend/src/kham-benh/`, đừng đoán.

Trang cần nối (đọc tên thật trong `frontend/src/pages/`): lễ tân (lịch hôm nay, hồ sơ bệnh nhân + khám vãng lai), bác sĩ (hàng chờ khám, đã khám).

## 1. Lớp API: `frontend/src/api/le-tan.ts` và `frontend/src/api/bac-si.ts`
Mỗi hàm một endpoint, có kiểu dữ liệu:
- Lễ tân: `GET /reception/today?doctorId=`, `POST /reception/appointments/:id/arrive`, `POST /reception/walk-ins`, `GET /reception/patients?q=`, `PATCH /reception/patients/:id`, `PATCH /reception/appointments/:id` (đổi bác sĩ hoặc lý do).
- Bác sĩ: `GET /doctor/queue`, `GET /doctor/medicines`, `POST /doctor/appointments/:id/finish`, `GET /doctor/done?date=&q=`, `PATCH /doctor/appointments/:id/record`.
Ngày, giờ, trạng thái, giới tính, tiền đi qua `chuyen-doi.ts`. Giờ đến (`arrivedAt`) là ISO UTC, hiển thị theo giờ Việt Nam.

## 2. Lễ tân
- **Lịch hôm nay**: lấy từ `GET /reception/today`, không dùng `TODAY` cố định. Nút "Đã đến" gọi `arrive`, cấp số thứ tự ngay (số trả về từ backend). Hiện đúng câu báo lỗi backend. Sau thao tác thành công, tải lại danh sách từ API.
- **Hồ sơ / vãng lai**: tìm hồ sơ (`patients?q=`), sửa hồ sơ (`PATCH patients`), đăng ký khám vãng lai (`walk-ins`: lễ tân chọn bác sĩ, hệ thống **không** tự đổi sang bác sĩ khác), đổi bác sĩ hoặc lý do của lượt khám (`PATCH appointments`). Danh sách bác sĩ cho ô chọn lấy từ `GET /doctors`.
- Các nút mới (dời lịch khi đến trễ, không đến, cấp lại số, danh sách lịch bị hủy vì bác sĩ nghỉ) **chưa có trên giao diện**, để bước 09. Chỉ cần viết sẵn các hàm API tương ứng trong `le-tan.ts` (`move-late`, `no-show`, `reissue-number`, `leave-cancellations`) cho 09 dùng.

## 3. Bác sĩ
- **Hàng chờ khám**: lấy từ `GET /doctor/queue` (đã sắp theo thứ tự backend tính, giữ nguyên thứ tự đó, đừng sắp lại ở giao diện). Danh sách thuốc cho ô kê đơn lấy từ `GET /doctor/medicines` (chỉ thuốc đang bán).
- **Kết thúc khám** gọi `POST /doctor/appointments/:id/finish` gửi `symptom`, `diagnosis`, `recheck` (`none|1w|2w|1m`), `lines` (`medicineId`, `qty`, `usage` nếu giao diện có). Giữ nguyên các kiểm tra ở giao diện, nhưng câu lỗi cuối cùng lấy từ backend. Sau khi thành công tải lại hàng chờ. Kết quả có `visitFee`, `recheckDate`: hiển thị ở chỗ giao diện đang hiện tiền khám, ngày tái khám (đổi `YYYY-MM-DD` sang `dd/MM/yyyy`).
- **Đã khám**: lấy từ `GET /doctor/done` (lọc ngày, tìm tên). Sửa bệnh án trong ngày gọi `PATCH .../record`.
- Hàng chờ rỗng thì hiện chữ "chưa có bệnh nhân" kiểu giao diện đang dùng.

## Kiểm tra cuối
`npm run build`, `npm run lint` và test của frontend, báo kết quả thật. Viết 5–10 dòng tiếng Việt đơn giản: đã làm gì, file nào, cách chạy thử (bệnh nhân đặt lịch → lễ tân bấm Đã đến, thấy số thứ tự → bác sĩ thấy trong hàng chờ, kê đơn, kết thúc khám → sang "Đã khám"; đăng ký vãng lai; đổi bác sĩ), chỗ nào chưa chắc.
