# Bước 8b – Nối giao diện: bệnh nhân (hồ sơ bác sĩ, đặt lịch, lịch của tôi, lịch sử khám)

Làm SAU bước 8a. **Chỉ làm 8b, xong thì dừng.** Đọc `AGENTS.md` trước. Giao diện giữ nguyên, chỉ đổi nơi lấy dữ liệu. Dùng lại `src/api/client.ts`, `chuyen-doi.ts`, `useSession` của 8a. Đọc ít file nhất có thể.

Trang cần nối (đọc tên thật trong `frontend/src/pages/benh-nhan/`): trang chủ bệnh nhân, đặt lịch, lịch của tôi (có thẻ "lịch sử khám/đã khám" nếu có).

## 0. Sửa nhỏ ở backend trước (kèm test)
Ở `backend/src/lich-hen/lich-hen.service.ts`, hàm `layLichCuaToi` (`GET /appointments/mine`) hiện còn hai điểm cần sửa để giao diện khỏi phải đoán:
1. Mọi trường tiền (`visitFee`, `drugFee`, `total`, `unitPrice`...) bọc `Number(...)` như `GET /appointments/history`.
2. Trạng thái đơn thuốc trả ra là trạng thái **suy ra** `new | waitingPay | paid | delivered` (dùng `suyRaTrangThaiDon` trong `backend/src/dung-chung/quy-tac-don-thuoc.ts`), không phải trạng thái thô của DB. Hóa đơn: `drugFee` là `null` khi đơn thuốc chưa được dược sĩ tính, là `0` khi không có đơn thuốc.
Thêm hoặc sửa test (Vitest) cho hai điểm này. Chạy `npm run build`, `npm run lint`, `npm run test` trong `backend/`.

## 1. Lớp API cho bệnh nhân: `frontend/src/api/benh-nhan.ts`
Mỗi hàm một endpoint, có kiểu dữ liệu, đọc `backend/src/lich-hen/*.controller.ts` và `backend/src/bac-si*/` (hoặc thư mục tương ứng) để lấy đúng tên trường:
- danh sách chuyên khoa và bác sĩ (`GET /doctors`, kèm `?date=`; bác sĩ có `title, position, strengths, experienceYears, intro`), 
- `GET /doctors/:id/slots?date=YYYY-MM-DD` (mỗi khung có số chỗ còn, `bookable`, `full`; kèm `hasShift`, `bookingOpen`),
- `GET /appointments/window` (`today`, `lastBookableDate`),
- `POST /appointments`, `PATCH /appointments/:id`, `POST /appointments/:id/cancel`,
- `GET /appointments/mine`, `GET /appointments/history`.
Mọi chuyển đổi (ngày, giờ, trạng thái) đi qua `chuyen-doi.ts`.

## 2. Nối từng trang
- **Đặt lịch**: danh sách bác sĩ và chuyên khoa lấy từ API. Khung giờ lấy từ `GET /doctors/:id/slots`, **không dùng** `slotTimes` cố định trong `config.ts` nữa. Chỉ cho chọn ngày từ `today` đến `lastBookableDate` (lấy từ `/appointments/window`, thay `TODAY` và `BOOKING_DAYS` cố định). Khung `bookable: false` thì không cho chọn (dùng kiểu "không chọn được" đã có sẵn trên giao diện, **chưa cần tô màu riêng**, việc đó để bước 09). Bác sĩ `hasShift: false` thì không cho chọn. Ngày `bookingOpen: false` thì hiện dòng chữ `Chưa mở đặt, mở vào Chủ nhật` thay cho danh sách giờ.
- Đặt, đổi, hủy lịch: gọi API, nút có trạng thái "đang xử lý". Sau khi thành công thì **tải lại danh sách từ API**, không tự sửa dữ liệu cục bộ. Lỗi hiện đúng câu backend trả (ví dụ đủ 3 người).
- **Trang chủ và lịch của tôi**: lịch hẹn, số thứ tự, tình trạng đơn thuốc và hóa đơn lấy từ `GET /appointments/mine`. Thẻ lịch sử/đã khám (nếu có) lấy từ `GET /appointments/history` (ngày khám, bác sĩ, chuyên khoa, chẩn đoán, thuốc, ngày tái khám, tiền khám, tiền thuốc, tổng, đã thanh toán). Bỏ phần "lần khám cũ" lấy từ dữ liệu giả (`pastVisits`).
- Thông tin bác sĩ (học vị, chức vụ, thế mạnh, kinh nghiệm, giới thiệu): **nếu giao diện hiện chưa có chỗ hiển thị thì chưa thêm**, để bước 09. Chỉ cần dữ liệu đã nằm trong kiểu dữ liệu của frontend.
- Mỗi trang có trạng thái "đang tải", "chưa có dữ liệu" và hiện lỗi mạng đơn giản bằng thành phần thông báo đã có.

## Kiểm tra cuối
`npm run build`, `npm run lint` và test của frontend, báo kết quả thật. Viết 5–10 dòng tiếng Việt đơn giản: đã làm gì, file nào, cách chạy thử (đăng nhập `benhnhan`, xem bác sĩ, đặt lịch rồi đổi, hủy; đặt người thứ 4 vào cùng khung giờ bằng 4 tài khoản bị từ chối; xem lịch sử), chỗ nào chưa chắc.
