# Bước 9d – Giao diện quản trị: trang "Lịch làm việc" (xếp ca)

Làm SAU bước 8d (trang quản trị đã nối API). **Chỉ làm 9d, xong thì dừng.** Đọc `AGENTS.md` trước. Giữ phong cách giao diện quản trị hiện có (thanh menu bên trái, thẻ trắng bo góc, nút, bảng), thêm mục **"Lịch làm việc"** vào menu quản trị (cạnh "Tài khoản và phân quyền", "Danh mục", "Thống kê"). Không thêm thư viện. Tên file bằng tiếng Việt không dấu như phần còn lại. Backend đã có sẵn từ bước 4b, 4c, 4e; đọc controller `backend/src/lich-lam-viec/` (hoặc tên tương ứng) để lấy đúng tên trường. Câu lỗi hiện nguyên văn từ backend.

## Việc cần làm (trang `quan-tri/LichLamViec.tsx`, `api/quan-tri.ts` hoặc `api/lich-lam-viec.ts`)
1. **Chọn tuần**: nút tuần trước, tuần sau, "Tuần này"; hiện khoảng ngày (thứ Hai đến Chủ nhật). Gọi `GET /admin/schedules?from=&to=` cho tuần đang xem.
2. **Bảng tuần**: hàng là bác sĩ (kèm chuyên khoa), cột là Thứ 2 đến Chủ nhật. Mỗi ô liệt kê các ca của ngày đó (ví dụ `07:00–12:00`, `13:00–17:30`). Ca nghỉ đột xuất (`NGHI`) gạch ngang màu đỏ nhạt. Ô có lịch đã đặt hiện nhỏ "(N lịch)". Ô trống hiện dấu gạch hoặc nút "+".
3. **Thêm ca**: nút "+ Thêm ca" (hoặc bấm ô trống) mở cửa sổ nhỏ: chọn bác sĩ, ngày, hai nút nhanh **"Ca sáng 07:00–12:00"** và **"Ca chiều 13:00–17:30"** (điền sẵn giờ bắt đầu, kết thúc), phút mỗi khung (mặc định 30). **Chủ nhật phòng khám chỉ mở ca sáng**: khi ngày đã chọn là Chủ nhật thì ẩn nút "Ca chiều 13:00–17:30" và ghi chú nhỏ "Chủ nhật chỉ có ca sáng". Gọi `POST /admin/schedules`. Kiểm tra giờ ở giao diện cho tiện, nhưng câu lỗi cuối cùng lấy từ backend.
4. **Sao chép tuần**: nút "Sao chép sang tuần sau" (chép tuần đang xem sang tuần kế tiếp; `fromMonday` và `toMonday` là thứ Hai của hai tuần) gọi `POST /admin/schedules/copy-week`, báo "Đã tạo N ca". Có hộp xác nhận. Ghi chú nhỏ: "Chép cả ca đã nghỉ đột xuất. Sau khi chép, hãy xóa ca của bác sĩ nào đã báo nghỉ trước 1 tuần."
5. **Từng ca**: bấm vào ca mở chi tiết, có nút **"Xóa ca"** (chỉ khi chưa có lịch, 409 thì hiện câu của backend) và **"Báo nghỉ đột xuất"**: hỏi lý do, hộp xác nhận ghi rõ "Ca này có N lịch đã đặt, sẽ bị hủy và báo bệnh nhân", rồi `POST /admin/schedules/:id/off`. Thành công thì hiện "Đã hủy N lịch"; nếu có bệnh nhân không có tài khoản thì hiện bảng **"Cần gọi điện báo"** (họ tên, số điện thoại).
6. Dòng nhắc nhỏ đầu trang (thêm: "Chủ nhật chỉ khám buổi sáng"): "Mỗi tuần, thứ 5 hoặc thứ 6 chốt lịch tuần sau với bác sĩ (qua Zalo). Bác sĩ nghỉ phải báo trước 1 tuần. Bệnh nhân chỉ đặt được lịch tuần sau từ Chủ nhật."
7. Tải lại danh sách từ API sau mỗi thao tác. Các nút có trạng thái "đang xử lý". Bảng có thể cuộn ngang trên màn hình nhỏ.

## Chủ nhật
Chỉ làm ở giao diện như trên, **không sửa backend** và không xóa ca nào đã có. Nếu trong dữ liệu mẫu (`seed-demo.sql`) có ca chiều Chủ nhật thì chỉ báo lại trong báo cáo, đừng tự xóa.

## Kiểm tra cuối
`npm run build`, `npm run lint`, test của frontend; báo kết quả thật. Viết 5–10 dòng tiếng Việt đơn giản: đã làm gì, file nào, cách chạy thử (xem tuần này; thêm ca sáng cho một bác sĩ; sao chép sang tuần sau; xóa một ca trống; báo nghỉ đột xuất một ca đã có lịch và thấy thông báo; bệnh nhân vào đặt lịch thấy đúng ca), chỗ nào chưa chắc.
