# Bước 9e – Giao diện: lịch của bác sĩ, khung giờ đầy tô đen, chuông thông báo

Làm SAU bước 8d. **Chỉ làm 9e, xong thì dừng.** Đọc `AGENTS.md` trước. Giữ phong cách giao diện hiện có, không thêm thư viện. Đọc controller `backend/src/bac-si/` (hoặc tên tương ứng) và thông báo (`thong-bao/`) để lấy đúng tên trường. Câu lỗi hiện nguyên văn từ backend.

## A. Bác sĩ: mục mới "Lịch của tôi" trên menu bác sĩ (yêu cầu của thầy: bác sĩ thấy bệnh nhân vừa đặt và giờ đã đặt)
- Chọn ngày (mặc định hôm nay, nút trước và sau). Gọi `GET /doctor/schedule?date=` (đã có từ bước 4b; nếu thiếu thì báo lại, đừng tự bịa).
- Hiện danh sách khung giờ của ca làm việc, mỗi khung ghi `07:00  1/3`. Khung đã đủ 3 người (`full: true`) **tô đen, chữ trắng**. Bấm một khung thì mở ra danh sách bệnh nhân trong khung đó: tên, lý do khám, trạng thái (Đã đặt, Đã đến, Đang khám, Đã khám).
- Ca `NGHI` hiện dòng "Đã báo nghỉ: <lý do>". Ngày không có ca hiện "Ngày này bạn không có lịch làm việc."
- **Tự làm mới mỗi 15 giây** để thấy người vừa đặt (dùng `setInterval`, nhớ xóa khi rời trang), kèm nút "Làm mới".

## B. Bệnh nhân: tô đen khung giờ đã đủ (trang "Đặt lịch" và "Đổi lịch")
- Khung `full: true` (đã đủ 3 người): **tô đen, chữ trắng**, ghi "Đã đủ", không bấm được. Khung xám gạch ngang giữ cho trường hợp khác (quá giờ, hoặc bạn đã có lịch giờ đó), có chú thích dưới bảng giờ cho cả hai kiểu.
- Bác sĩ không có ca ngày đang chọn (`hasShift: false`): thẻ bác sĩ xám, ghi "Không có lịch làm việc ngày này". Bên dưới hiện gợi ý "Bác sĩ cùng chuyên khoa còn lịch: <tên các bác sĩ cùng chuyên khoa có ca và còn chỗ>" (tự tính từ danh sách bác sĩ vừa tải). Cả chuyên khoa không ai có ca thì ghi "Ngày này chưa có lịch khám, vui lòng chọn ngày khác."
- Trang "Lịch của tôi": lịch bị hủy do bác sĩ nghỉ hiện lý do hủy và nút **"Đặt lại"** (chuyển sang trang đặt lịch với bác sĩ đó).
- Nếu đã có luật giới hạn số lịch (bước 4f): khi bệnh nhân đã có lịch với bác sĩ đang chọn trong ngày đang chọn, hiện dòng nhắc "Bạn đã có lịch với bác sĩ này trong ngày. Hãy vào Lịch của tôi để đổi giờ." Ở chế độ Đổi lịch thì không tính chính lịch đang đổi.

## C. Chuông thông báo (mọi vai trò, ở thanh trên)
- Hiện số thông báo chưa đọc trên biểu tượng chuông (`GET /notifications`, làm mới mỗi 30 giây, xóa bộ đếm khi rời trang). Bấm chuông mở danh sách (mới nhất trước), bấm một dòng thì `POST /notifications/:id/read`. Danh sách rỗng hiện "Chưa có thông báo." Gỡ mọi dữ liệu thông báo giả cũ nếu còn.

## Kiểm tra cuối
`npm run build`, `npm run lint`, test của frontend; báo kết quả thật. Viết 5–10 dòng tiếng Việt đơn giản: đã làm gì, file nào, cách chạy thử (bệnh nhân đặt lịch thì bác sĩ thấy trong "Lịch của tôi" trong vòng 15 giây; đặt đủ 3 người một khung thì khung đó đen ở cả trang bệnh nhân lẫn trang bác sĩ; quản trị báo nghỉ đột xuất thì bệnh nhân thấy số trên chuông, lịch hiện "Đặt lại"), chỗ nào chưa chắc.
