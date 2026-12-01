# Việc còn lại của đồ án (cập nhật 30/11/2026, buổi sáng)

Đặt file này ở `docs/VIEC-CON-LAI.md`. Xong việc nào thì gạch bỏ hoặc xóa dòng đó.

## A. Vừa xong và cần chốt
- [x] Prompt 04c (sửa nhỏ lịch làm việc) và 04d (tuần sau mở đặt vào Chủ nhật): đã chạy, đã kiểm tra code. Build, lint xanh, 77 test xanh.
- [ ] Tìm "14 ngày" trong toàn dự án (Ctrl+Shift+F trong Antigravity). Còn sót ở `AGENTS.md` hoặc `docs/prompts/` thì sửa thành quy tắc mới.
- [x] Commit và Push nhánh `Nhat-Khang` (xong 29/11).
- [x] Chạy prompt 04e (sao chép tuần chép cả ca nghỉ đột xuất): đã chạy, thử thật đạt, 79 test xanh.
- [ ] Commit và Push nhánh `Nhat-Khang` sau 04e, 05a, 05b (gộp được một lần nếu chưa Push).

## A2. Ghi nhớ từ bước 06a (làm TRƯỚC khi nối giao diện ở bước 8a/8b)
- [ ] (Đã thử 30/11: giá bác sĩ ở `GET /api/doctors` ra `Int32`, đạt. Còn lại `GET /appointments/mine`, xem dòng bên dưới.) **Số tiền trong JSON phải là SỐ, không phải chữ.** MySQL có thể trả cột tiền (`gia_kham`, `gia`, `don_gia`, `tien_kham`...) dạng chữ `"50000"`. Giao diện cộng tiền khám với tiền thuốc, nếu là chữ thì ra `"50000" + "3000" = "500003000"`. Cách thử: gõ `.GetType().Name` sau giá trị tiền, phải ra `Int32`, `Int64` hoặc `Decimal`, không được ra `String`. Đã thử đạt (30/11): `price` ở `GET /api/doctor/medicines` và `visitFee` ở kết quả `finish` đều là số. Còn phải thử: giá khám ở `GET /api/doctors`, và các số tiền của 06b (`drugFee`, `total`). Ra `String` thì sửa bằng cách ép sang số ở chỗ trả ra (06b đã có luật này cho phần mới).
- [ ] (Tùy chọn) `lastVisit` ở `GET /api/doctor/queue` đang đọc toàn bộ lịch sử khám của người trong hàng chờ rồi mới chọn lần gần nhất. Dữ liệu demo ít nên chưa sao, nhưng nên đổi thành chỉ lấy lần gần nhất.
- [ ] (Tùy chọn) `ketThucKham` đọc giá khám của bác sĩ ngoài transaction. Nên đọc trong transaction cho đúng luật "chụp giá lúc khám".
- [ ] Kiểm tra `GET /api/appointments/mine`: các trường tiền (`invoice.visitFee`, `unitPrice`...) chưa được bọc `Number()` như ở `history`. Thử: `$mine = Invoke-RestMethod http://localhost:3000/api/appointments/mine -Headers $hp` rồi `$k = $mine | Where-Object { $_.status -eq 'DA_KHAM' }` và `$k.invoice.visitFee.GetType().Name`. Cũng nhớ: `mine` trả trạng thái đơn thô (`CHO_XU_LY`...), còn `history` mới có trạng thái đã suy ra (`new`/`waitingPay`/`paid`/`delivered`). Tab "Đã khám" của bệnh nhân phải dùng `history`.
- [ ] (Tùy chọn, cho gọn code; bước 07b đã có việc này) Hàm `khoangNgay` bị chép 2 lần ở `duoc-si.service.ts` và `thu-ngan.service.ts`; hàm `laNgayHopLe` bị chép ở `kham-benh.service.ts` và `lich-hen.service.ts`. Gom vào `backend/src/dung-chung/`.
- Ngày giờ trả ra từ API: ngày dạng `YYYY-MM-DD`; giờ ghi nhận (`paidAt`, `deliveredAt`) dạng ISO giờ UTC (`2026-11-30T10:08:16.656Z`, tức 17:08 giờ Việt Nam). Giao diện phải đổi sang giờ Việt Nam khi hiển thị. Lọc "hôm nay" dùng giờ máy chạy backend, nên khi demo chạy backend ngay trên máy của bạn (múi giờ Việt Nam).
- Mẹo thử bằng PowerShell: **không bọc `@()` quanh `Invoke-RestMethod`** (bản PowerShell của bạn trả mảng thành một khối, bọc thêm sẽ làm mảng lồng nhau). Dùng `$q = Invoke-RestMethod ...` rồi `$q[0].id`. SQL thì chạy ở tab SQL của phpMyAdmin, không gõ vào PowerShell.

## B. Làm ở các bước sau
- [x] Giờ ca thật đã chốt: sáng 07:00–12:00, chiều 13:00–17:30, mỗi khung 30 phút (10 khung sáng + 9 khung chiều). Việc còn lại: chạy 2 câu SQL cập nhật ca đang có trong phpMyAdmin (xem hướng dẫn chat ngày 29/11), và dùng `seed-demo.sql` mới nếu tạo lại CSDL.
- [x] Bước 05 (lễ tân) làm hai lượt, đã chạy xong, thử thật đạt, 95 test xanh:
  - [x] `05a-le-tan-den-kham.md` (danh sách trong ngày, đã đến, dời lịch, không đến, cấp số mới).
  - [x] `05b-le-tan-vang-lai-va-bao-nghi.md` (vãng lai, hồ sơ, danh sách báo khi bác sĩ nghỉ, chặn đổi lịch ngày đã qua).
  - [ ] Xóa file cũ `docs/prompts/05-le-tan.md` và `05b-le-tan-vang-lai.md` (bản cũ, đã được 05a và 05b mới thay thế).
- [ ] Bước 06 (khám, kê thuốc, thu tiền; 06a và 06b đã chạy và thử thật đạt 30/11, 113 test xanh) làm hai lượt, mỗi lượt một cuộc trò chuyện mới, build, lint, test xanh, thử thật, commit và Push:
  - [x] `@docs/prompts/06a-bac-si-kham-benh.md` (hàng chờ khám, kết thúc khám tạo bệnh án + đơn thuốc + hóa đơn, sửa bệnh án trong ngày).
  - [x] `@docs/prompts/06b-duoc-si-thu-ngan-lich-su.md` (dược sĩ tính tiền thuốc, thu ngân thu tiền mặt, dược sĩ giao thuốc, bệnh nhân xem lịch sử khám).
  - [ ] Xóa file cũ `docs/prompts/06-kham-thuoc-tien.md` (đã được 06a và 06b thay thế).
- [x] Bước 07 (07a, 07b) chạy xong, thử thật đạt 30/11 (141 test xanh). Dọn: xóa `docs/prompts/07-quan-tri.md`; thuốc `Thuoc Thu Nghiem` và tài khoản `letan.thu2` là dữ liệu test, xóa trước demo.
- [ ] Bước 8 (nối giao diện với backend), bốn lượt, mỗi lượt một cuộc trò chuyện mới, thử thật sau mỗi lượt:
  - [ ] `@docs/prompts/08a-noi-giao-dien-nen-dang-nhap.md` (CORS, lớp gọi API, lớp chuyển đổi, phiên đăng nhập, đăng ký/OTP/quên mật khẩu, `code` OTP, 401 về trang đăng nhập).
  - [ ] `@docs/prompts/08b-noi-giao-dien-benh-nhan.md` (sửa `appointments/mine`, bác sĩ, đặt/đổi/hủy, lịch của tôi, lịch sử khám, `window`).
  - [ ] `@docs/prompts/08c-noi-giao-dien-le-tan-bac-si.md`.
  - [ ] `@docs/prompts/08d-noi-giao-dien-duoc-si-thu-ngan-quan-tri.md` (kèm bỏ kho dữ liệu giả, thống kê thật).
  - [ ] Xóa file cũ `docs/prompts/08a-noi-front-dang-nhap.md` và `08b-noi-front-nhan-vien.md`.
  - [ ] Bỏ theo dõi `frontend/.env` trong Git: chạy `git rm --cached frontend/.env` (giữ nguyên file trên máy), rồi Commit.
- [ ] Dọn sau (tùy chọn): hàm `laNgayHopLe` còn bản riêng ở `bac-si`, `le-tan`, `lich-lam-viec`.
- [ ] Bước 4f (backend) `@docs/prompts/04f-gioi-han-dat-lich-moi-benh-nhan.md`: chặn một bệnh nhân đặt tràn (tối đa 1 lịch/bác sĩ/ngày, 2 lịch/ngày, 5 lịch sắp tới). Phát hiện 01/12 khi thử 8b.
- [ ] Bước 5c (backend) `@docs/prompts/05c-le-tan-hoan-tac-den-va-huy-luot.md`: lễ tân hoàn tác "đã đến" nhầm và hủy lượt khám. Hai nút tương ứng trên trang lễ tân làm ở bước 09.
- [ ] Bước 9a `@docs/prompts/09a-giao-dien-ho-so-bac-si.md` (yêu cầu của thầy: chỉ chuột vào bác sĩ thì hiện hồ sơ; làm được ngay sau 8b).
- [ ] Bước 9b `@docs/prompts/09b-giao-dien-quan-tri-ho-so-bac-si.md` (quản trị nhập và sửa hồ sơ bác sĩ; làm sau 8d và 9a).
- [ ] Bước 09 làm ba lượt, sau 9b: `@docs/prompts/09c-giao-dien-le-tan-nut-moi.md` (lễ tân: dời lịch, không đến, hoàn tác, hủy lượt, báo nghỉ), `@docs/prompts/09d-giao-dien-xep-ca-quan-tri.md` (trang xếp ca của quản trị), `@docs/prompts/09e-giao-dien-lich-bac-si-khung-den-chuong.md` (lịch của bác sĩ, khung đầy tô đen, chuông thông báo). Các file này thay file cũ `docs/prompts/09-giao-dien-lich-lam-viec.md` (xóa file cũ đó).
- [ ] Bước 6c (backend + trang bác sĩ) `@docs/prompts/06c-bac-si-goi-vao-kham-theo-thu-tu.md`: bác sĩ chỉ gọi được người đầu hàng chờ, "Đang khám" lưu thật (`DANG_KHAM`), có "bỏ qua" khi bệnh nhân vắng mặt. Phát hiện 01/12. Làm sau 8c, trước 8d.
- [ ] (Tùy chọn, 09) Trang "Hồ sơ bệnh nhân" của lễ tân đang chỉ hiện lịch hôm nay; cần endpoint lấy lịch sử khám của một bệnh nhân nếu thầy yêu cầu.
- [ ] Ngày `26/10/2026` ở góc trang bác sĩ là `TODAY` giả: 8d sẽ dọn.
- [ ] Đặt lịch xong tạo thông báo `DAT_LICH` cho bệnh nhân (tùy chọn).
- [ ] Giới hạn số lần đăng nhập sai liên tục (tùy chọn).
- [ ] Khi gửi email thật: bỏ dòng in mã OTP ra console.

## C. Trước ngày demo với thầy
- [ ] Xóa dữ liệu thử trong phpMyAdmin: các lịch hẹn thử (kể cả lịch "test 05a", "test 05b", lịch id 5), hồ sơ bệnh nhân `Tran Van Test`, hóa đơn/đơn thuốc/bệnh án thử của bước 06, tài khoản `thu1`, các thông báo thử.
- [ ] Kiểm tra lịch làm việc còn đủ ngày (đã chép tới khoảng 27/12/2026). Bệnh nhân chỉ đặt được đến Chủ nhật của tuần đang mở (Chủ nhật thì mở thêm cả tuần kế tiếp), nên cần thêm ca bằng chức năng sao chép tuần của quản trị viên.
- [ ] Bỏ `GIO_GIA_LAP` trong `backend/.env` (nếu có).
- [ ] Wampserver xanh, `npm run build`, `npm run lint`, `npm run test` đều xanh.
- [ ] Chuẩn bị trả lời thầy: tô đen khi đủ 3 người; ca do quản trị viên xếp; thứ 5 hoặc thứ 6 hằng tuần nhắn Zalo chốt lịch; Chủ nhật mở đặt cho tuần kế tiếp; bác sĩ nghỉ phải báo trước 1 tuần; nghỉ đột xuất thì đánh dấu ca nghỉ, hệ thống hủy lịch và báo bệnh nhân.

## D. Còn bỏ ngỏ, cần chốt với nhóm
- [ ] Dùng TypeORM hay Prisma (backend đang dùng TypeORM).
- [ ] Giữ `ho_ten` trong bảng `tai_khoan` hay tách bảng nhân viên.
- [ ] Cập nhật file Word đồ án cho khớp các thay đổi thiết kế CSDL.
