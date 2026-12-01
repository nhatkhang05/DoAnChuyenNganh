# Bước 9 – Giao diện mới: hồ sơ bác sĩ, đặt lịch theo ca, "Lịch của tôi", xếp ca

**Chỉ làm khi bước 4, 4b, 5 (backend) và 8a, 8b (nối frontend) đã chạy.** Làm trong `frontend/`. Giữ đúng phong cách giao diện hiện có (màu, bo góc, cỡ chữ, component sẵn có). **Không thêm thư viện.** Đặt tên file, hàm, component bằng tiếng Việt không dấu như phần còn lại. Dữ liệu lấy từ API (xem endpoint ở prompt 04 và 04b), không đọc từ localStorage.

## A. Bệnh nhân – đặt lịch (sửa trang đặt lịch hiện có)
Trình tự mới: **Chuyên khoa → Ngày → Bác sĩ → Giờ**.
1. Chọn chuyên khoa (từ `GET /specialties`).
2. Chọn ngày từ hôm nay đến `lastBookableDate` (thanh chọn ngày lấy từ `GET /appointments/window`; tuần sau mở đặt vào Chủ nhật, thứ 5 và thứ 6 là lúc bác sĩ báo nghỉ, quản trị chốt lịch). Ngày quá khứ không chọn được.
3. Gọi `GET /doctors?specialtyId=&date=`. Mỗi bác sĩ là 1 thẻ: họ tên có danh hiệu (`title` + tên), chức vụ, "Thế mạnh: ...", số năm kinh nghiệm, giá khám, "còn N chỗ". Có nút **"Xem hồ sơ"** mở cửa sổ nhỏ hiện đủ thông tin (danh hiệu, chức vụ, thế mạnh, kinh nghiệm, giới thiệu, chuyên khoa, giá khám).
4. Bác sĩ `hasShift = false`: thẻ màu xám, chữ "Không có lịch làm việc ngày này", không chọn được. Bên dưới ghi gợi ý: "Bác sĩ cùng chuyên khoa còn lịch: <tên các bác sĩ cùng chuyên khoa có `hasShift` và `freeSpots > 0`>" (tự tính từ danh sách vừa nhận). Nếu cả chuyên khoa không ai có lịch: "Ngày này chưa có lịch khám, vui lòng chọn ngày khác."
5. Chọn bác sĩ → `GET /doctors/:id/slots?date=` → các nút giờ. Nút ghi `08:30 còn 2 chỗ`. `full` thì **tô đen**, chữ trắng, không bấm được, ghi "Đủ 3 người". `bookable = false` mà chưa đủ (đã qua/quá sát giờ) thì xám nhạt.
6. Xác nhận đặt → `POST /appointments`. Thành công hiện "Đặt lịch thành công" ngay (không chờ lễ tân). Lỗi 409 hiện đúng `message` từ backend và **tải lại danh sách giờ** (có thể vừa đủ chỗ).
7. Trang "Lịch của tôi" (bệnh nhân): lịch bị hủy do bác sĩ nghỉ hiện `ly_do_huy` và nút "Đặt lại".

## B. Bác sĩ – trang "Lịch của tôi" (mục mới trên thanh menu bác sĩ)
- Chọn ngày (mặc định hôm nay). Gọi `GET /doctor/schedule?date=`.
- Hiện danh sách khung giờ: `08:00  1/3`, `08:30  3/3`... Khung `full` **tô đen**, chữ trắng. Bấm vào 1 khung thì mở ra tên bệnh nhân + lý do khám + trạng thái.
- Tự làm mới mỗi 15 giây (`setInterval`, nhớ xóa khi rời trang) để bác sĩ thấy người vừa đặt. Có nút "Làm mới".
- Ca `NGHI` hiện dòng "Đã báo nghỉ: <lý do>".
- Hàng đợi "Bệnh nhân chờ khám" (trang cũ): sắp theo `priorityTime`, thêm cột "Giờ hẹn" và "Giờ đến"; dòng đầu có nhãn "Gọi tiếp".

## C. Quản trị – trang "Lịch làm việc" (mục mới trên thanh menu quản trị)
- Chọn tuần (nút tuần trước / tuần sau). Bảng: hàng = bác sĩ, cột = Thứ 2 → Chủ nhật; mỗi ô liệt kê ca (`08:00–11:30`). Ca `NGHI` hiện gạch ngang màu đỏ. Ô có số lịch đã đặt thì hiện nhỏ "(2 lịch)".
- Nút **"Thêm ca"** (chọn bác sĩ, ngày, giờ bắt đầu, giờ kết thúc, phút mỗi khung) → `POST /admin/schedules`.
- Nút **"Sao chép từ tuần trước"** → `POST /admin/schedules/copy-week`, báo "Đã tạo N ca".
- Mỗi ca có **"Xóa"** (hiện lỗi 409 nếu đã có bệnh nhân) và **"Nghỉ đột xuất"**: hỏi lý do, hộp xác nhận ghi rõ "Ca này có N lịch đã đặt, sẽ bị hủy và báo bệnh nhân", rồi `POST /admin/schedules/:id/off`. Thành công thì hiện kết quả: "Đã hủy N lịch". Nếu `benhNhanKhongCoTaiKhoan` không rỗng, hiện bảng "Cần gọi điện báo" (họ tên + số điện thoại).
- Dòng nhắc nhỏ đầu trang: "Mỗi tuần, thứ 5 hoặc thứ 6 chốt lịch tuần sau với bác sĩ (qua Zalo). Bác sĩ nghỉ phải báo trước 1 tuần."

## D. Chuông thông báo (mọi vai trò, ở thanh trên)
- Hiện số thông báo chưa đọc (`GET /notifications`, làm mới mỗi 30 giây). Bấm vào mở danh sách, bấm 1 dòng thì `POST /notifications/:id/read`.

## E. Lễ tân
- Bảng hôm nay có cột "Giờ hẹn", "Giờ đến", "Giờ ưu tiên", "Số thứ tự". Chú thích nhỏ: "Số để tra cứu; thứ tự gọi khám theo giờ hẹn".
- Bấm "Đã đến" → hiện số thứ tự và giờ ưu tiên. Nếu backend trả `DEN_TRE` (trễ quá 30 phút): hiện hộp 2 nút **"Dời lịch (giữ bác sĩ này)"** → `move-late`, và **"Báo không đến"** → `no-show`. Nếu `move-late` trả hết chỗ thì hiện 2 lựa chọn cho bệnh nhân quyết: "Đặt ngày khác với bác sĩ này" hoặc danh sách bác sĩ gợi ý (chỉ chọn khi bệnh nhân đồng ý). **Không bao giờ tự đổi bác sĩ.**
- Dòng bệnh nhân đã có số có nút phụ "Cấp số mới" (bệnh nhân bị bỏ lượt) → `reissue-number`, có hộp xác nhận.
- Khám vãng lai: lễ tân chọn đúng bác sĩ bệnh nhân muốn. Hiện khung giờ hệ thống đã xếp; 409 kèm `suggestions` thì hiện gợi ý như trên.

Kiểm tra: `npm run build`, `npm run lint`. Thử tay: đặt lịch vào ngày bác sĩ Nguyễn Minh Anh không có ca (thứ Ba) → thấy xám + gợi ý bác sĩ Võ Thanh Tùng; đặt đủ 3 người 1 khung → khung tô đen ở cả trang bệnh nhân và "Lịch của tôi"; quản trị bấm "Nghỉ đột xuất" → bệnh nhân thấy thông báo.
