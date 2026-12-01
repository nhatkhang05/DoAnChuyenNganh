# Bước 9c – Giao diện lễ tân: các nút mới (trễ giờ, không đến, hoàn tác, hủy lượt, báo nghỉ)

Làm SAU bước 05c và 06c (backend đã có các endpoint) và 8c (trang lễ tân đã nối API). **Chỉ làm 9c, xong thì dừng.** Đọc `AGENTS.md` trước. Giữ phong cách giao diện hiện có (màu, bo góc, kiểu nút, kiểu thẻ và thông báo đã có), không thêm thư viện. Làm trong `frontend/src/pages/le-tan/LichHomNay.tsx` và `frontend/src/api/le-tan.ts` (các hàm `move-late`, `no-show`, `reissue-number`, `leave-cancellations` đã được viết sẵn ở 8c, bổ sung `undo-arrival` và `cancel-visit`). Đọc controller `backend/src/le-tan/` để lấy đúng tên trường. Đây là luật nghiệp vụ, **câu báo lỗi lấy nguyên văn từ backend**.

## 1. Nút theo trạng thái từng dòng (trang "Lịch hôm nay")
- **Chưa đến** (đặt trước, "Đã đặt"): nút "Đã đến" như hiện có. Nếu backend trả lỗi `DEN_TRE` (đến trễ hơn 30 phút) hoặc lịch đã trễ quá 30 phút so với giờ hẹn: hiện hộp nhỏ hai nút **"Dời lịch (giữ bác sĩ này)"** (gọi `move-late`) và **"Báo không đến"** (gọi `no-show`), có hộp xác nhận. Bệnh nhân chưa trễ quá 30 phút thì không hiện hai nút này.
- `move-late` trả hết chỗ (409 kèm `options.suggestions`): hiện thông báo "Bác sĩ này hôm nay đã hết chỗ" và danh sách bác sĩ gợi ý cùng chuyên khoa (tên và số chỗ còn). Đây chỉ để lễ tân nói với bệnh nhân, **không bao giờ tự đổi bác sĩ**; muốn đổi thì bệnh nhân đồng ý và lễ tân dùng chức năng đổi bác sĩ hoặc đăng ký lại.
- **Đã đến, chờ khám** (`arrived`, bác sĩ chưa gọi): hiện hai nút phụ **"Hoàn tác"** (`undo-arrival`, chỉ với lịch đặt trước, không phải vãng lai) và **"Hủy lượt"** (`cancel-visit`, cho cả vãng lai), cả hai có hộp xác nhận có chữ giải thích ("Hoàn tác: bệnh nhân quay về trạng thái Đã đặt và mất số thứ tự" / "Hủy lượt: bệnh nhân bỏ về, lượt khám bị hủy"). Thêm nút phụ **"Cấp số mới"** (`reissue-number`, bệnh nhân bị bỏ lượt khi gọi) có xác nhận.
- **Đang khám** (`DANG_KHAM`, mã trạng thái từ API): hiện nhãn "Đang khám", **ẩn** các nút trên (backend cũng chặn).
- **Đã khám, đã hủy, không đến**: hiện nhãn trạng thái, không nút.
- Sau mỗi thao tác thành công: tải lại danh sách từ API. Nút có trạng thái "đang xử lý".

## 2. Khu vực "Lịch bị hủy do bác sĩ nghỉ"
Một thẻ hoặc tab nhỏ trên trang lễ tân, gọi `GET /reception/leave-cancellations` (mặc định từ hôm nay, 7 ngày tới; có hai ô chọn ngày nếu dễ làm). Mỗi dòng: ngày, giờ, bác sĩ, tên và số điện thoại bệnh nhân, lý do, nhãn "Đã báo trong ứng dụng" (có tài khoản) hoặc **"Cần gọi điện"** (không có tài khoản, nổi bật hơn), cùng gợi ý bác sĩ cùng chuyên khoa còn ca. Danh sách rỗng thì hiện "Không có lịch nào bị hủy do bác sĩ nghỉ."

## 3. Lọc nhanh
Trên khung "Hàng chờ khám" hoặc danh sách hôm nay thêm ô chọn **lọc theo bác sĩ** (dùng tham số `doctorId` của `GET /reception/today`). Số thứ tự vẫn chung cho cả phòng khám.

## Kiểm tra cuối
`npm run build`, `npm run lint`, test của frontend; báo kết quả thật. Viết 5–10 dòng tiếng Việt đơn giản: đã làm gì, file nào, cách chạy thử (bấm Đã đến rồi Hoàn tác; Hủy lượt; bác sĩ gọi vào khám thì hai nút biến mất; lịch hôm nay trễ hơn 30 phút thì hiện Dời lịch và Báo không đến; admin báo nghỉ đột xuất thì lễ tân thấy ở khu "Lịch bị hủy do bác sĩ nghỉ"), chỗ nào chưa chắc.
