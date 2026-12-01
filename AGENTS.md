# AGENTS.md – Đồ án: Hệ thống đặt lịch và quản lý quy trình khám bệnh

Người dùng là sinh viên, có thể bị thầy hỏi giải thích code. Vì vậy: **code ngắn, dễ đọc, comment tiếng Việt đơn giản, ít thuật ngữ, không làm màu.**

## Cấu trúc
- `frontend/`  React + TypeScript + Vite + Tailwind. Giao diện đã xong và đã test. **KHÔNG đổi giao diện (màu, bố cục, chữ), chỉ đổi cách lấy dữ liệu khi được yêu cầu.**
- `backend/`   NestJS 12 (ESM) + TypeORM + MySQL 8.
- `database/schema.sql` là **nguồn sự thật** của cơ sở dữ liệu. `database/erd.mmd` là sơ đồ. `database/seed-demo.sql` là dữ liệu mẫu (tài khoản, hồ sơ bác sĩ, ca làm việc). `database/migration-*.sql` chỉ để sửa database đã tạo sẵn.
- `docs/prompts/` các bước làm, mỗi file 1 bước nhỏ. Chỉ làm đúng bước được giao, xong thì dừng.

## Luật nghiệp vụ đã viết và test sẵn (đây là ĐẶC TẢ, backend phải cho kết quả giống)
- `frontend/src/store/domain/*.ts`  (dang-nhap, dat-lich, le-tan, kham-benh, duoc-si, thanh-toan, quan-tri)
- `frontend/tests/rules.test.ts`    (20 bài test, chạy bằng `npm run test:rules` trong `frontend/`)
- Frontend đã đổi tên file, hàm, component sang tiếng Việt không dấu (`datLich`, `ketThucKham`, `BoCucBenhNhan`...). Riêng thuộc tính trong `frontend/src/types/index.ts` (`doctorId`, `patientId`...) còn tiếng Anh.
- Câu báo lỗi tiếng Việt trong các file đó: backend trả lại **đúng câu chữ đó** để giao diện không phải đổi.
Khi không chắc một luật, đọc file domain tương ứng, đừng tự đoán.

## Quy tắc kỹ thuật backend
- Dự án ESM: import tương đối **phải kết thúc bằng `.js`** (vd `from './app.module.js'`). Không có `__dirname` (dùng `import.meta.dirname`).
- Test bằng **Vitest** (`vi.fn()`, không phải `jest.fn()`). Lint bằng oxlint: `npm run lint`.
- ORM là **TypeORM**. Tên bảng và cột lấy đúng theo `database/schema.sql` (`lich_hen`, `ngay_kham`...).
- **Cách đặt tên trong backend: tiếng Việt KHÔNG DẤU** cho mọi thứ do mình tự đặt. Class viết `PascalCase` (`LichHen`, `BacSi`, `DatLichService`), biến/hàm/thuộc tính viết `camelCase` (`ngayKham`, `datLich()`, `tongTienThuoc`), file và thư mục viết `kebab-case` (`lich-hen`, `dat-lich.service.ts`).
- **Giữ nguyên tiếng Anh** cho phần của NestJS: đuôi `.controller.ts`, `.service.ts`, `.module.ts`, `.entity.ts`, `.guard.ts`, và các từ khóa như `Controller`, `Injectable`. Ví dụ đúng: `lich-hen.controller.ts` chứa `class LichHenController`.
- **Đường dẫn API và tên trường JSON giữ như trong `docs/prompts/`** (tiếng Anh: `doctorId`, `fullName`, `/appointments`...) vì frontend đã dùng đúng các tên đó. Trong DTO/controller, đổi qua tên tiếng Việt để dùng trong code backend.
- Không dùng chữ có dấu trong tên file, class, biến. Comment thì viết tiếng Việt có dấu bình thường.
- `synchronize` phải là **false**. Bảng do `schema.sql` tạo, TypeORM chỉ đọc/ghi. Không để TypeORM tự sửa bảng.
- Mỗi chức năng 1 module: `controller` (nhận request) → `service` (luật nghiệp vụ) → repository của TypeORM. Không viết luật trong controller.
- Kiểm tra dữ liệu đầu vào ở backend (không tin frontend). Phân quyền bằng Guard ở backend, không chỉ ẩn nút.
- Thao tác đụng nhiều bảng dùng **transaction**.
- Mật khẩu băm bằng bcrypt. Không bao giờ trả `mat_khau_hash` ra ngoài. Không ghi mật khẩu/OTP vào log.
- Mọi đường dẫn API bắt đầu bằng `/api`. Lỗi trả về dạng `{ "message": "câu tiếng Việt" }` với mã 400/401/403/404/409.
- Không thêm thư viện nếu NestJS hoặc thư viện đang có đã làm được. Cần thêm thì nói rõ vì sao.

## Quy tắc nghiệp vụ cốt lõi (không được phá)
0. **Khung giờ đặt lịch sinh từ ca làm việc.** Quản trị viên xếp ca (`lich_lam_viec`) theo tuần (thứ 5 và thứ 6 là lúc bác sĩ báo nghỉ, quản trị viên chốt lịch tuần sau qua Zalo; lịch tuần sau mở cho bệnh nhân đặt vào Chủ nhật). Chỉ đặt được khung giờ nằm trong ca `trang_thai = 'LAM'` của bác sĩ đó; ngày chưa có ca hoặc chưa mở đặt thì chưa đặt được. Giờ đã qua hoặc còn dưới 30 phút nữa thì không cho đặt. Bệnh nhân đặt xong là **chốt luôn**, không cần lễ tân duyệt. Bác sĩ nghỉ đột xuất: quản trị đổi ca sang `NGHI` → các lịch trong ca đó thành `DA_HUY` (`ly_do_huy`) + gửi `thong_bao` cho bệnh nhân + gợi ý bác sĩ cùng chuyên khoa còn ca.
1. Mỗi khung giờ của 1 bác sĩ nhận **tối đa 3** bệnh nhân (đếm lịch có trạng thái khác `DA_HUY` và `KHONG_DEN`) (hằng số `SLOT_CAPACITY`). Bệnh nhân không có 2 lịch cùng ngày cùng giờ (kể cả khác bác sĩ). Đếm chỗ trong transaction + khóa dòng bác sĩ để 2 người đặt cùng lúc không vượt 3.
2. Số thứ tự đánh theo **ngày, cho cả phòng khám**, mỗi ngày bắt đầu từ 1, cấp khi lễ tân xác nhận bệnh nhân đến. Số thứ tự chỉ là "vé". **Thứ tự gọi khám** tính theo giờ ưu tiên = giờ hẹn hoặc giờ đến, lấy cái **muộn hơn** (`GREATEST(gio_kham, gio_den)`): đến sớm thì chờ đúng lượt hẹn, đến trễ thì xếp lùi. Cấp số ngay lúc lễ tân bấm "đã đến" (đến sớm thì ngồi phòng chờ tới giờ hẹn mới được gọi; đến trễ thì số tự lớn hơn người đến đúng giờ, không cần cấp lại). Trễ **quá 30 phút** thì lễ tân chọn: dời lịch (giữ nguyên bác sĩ, xếp khung đang diễn ra hoặc khung kế tiếp còn chỗ) hoặc báo `KHONG_DEN`. Bệnh nhân bị bỏ lượt thì "cấp số mới" (xếp lùi). Vãng lai: lễ tân chọn đúng bác sĩ bệnh nhân muốn, xếp vào khung gần nhất còn chỗ (vẫn tối đa 3), không chen vào khung đã đủ. **Không bao giờ tự đổi sang bác sĩ khác**; bác sĩ cùng chuyên khoa chỉ là gợi ý để bệnh nhân tự chọn. Các hàm luật này đã viết sẵn ở `backend/src/dung-chung/quy-tac-lich.ts` (có test), dùng lại, không viết lại.
3. Tài khoản đã có dữ liệu (lịch hẹn, bệnh án, hóa đơn...) **chỉ khóa, không xóa**. Chưa có dữ liệu mới được xóa. Khóa bác sĩ bị chặn nếu còn lịch sắp tới (`DA_DAT`/`DA_DEN`). Tài khoản bị khóa không đăng nhập được và token đang dùng bị từ chối ngay (kiểm tra trạng thái trong DB mỗi request).
4. Giá khám và giá thuốc **chụp lại lúc khám** (`hoa_don.tien_kham`, `chi_tiet_don_thuoc.don_gia`). Đổi giá sau không ảnh hưởng hóa đơn cũ.
5. Luồng tiền: bác sĩ kết thúc khám → tạo `phieu_kham`, `don_thuoc` (nếu có thuốc), `hoa_don`. Dược sĩ tính tiền thuốc (`don_thuoc` → `DA_TINH_TIEN`). Thu ngân chỉ thu khi tiền thuốc đã tính (hoặc không có đơn thuốc). Dược sĩ chỉ giao thuốc sau khi đã thanh toán (`DA_GIAO`). Hiện **chỉ thanh toán tiền mặt**.
6. Trạng thái lịch hẹn: frontend `booked/arrived/done/cancelled` = DB `DA_DAT/DA_DEN/DA_KHAM/DA_HUY`. `DANG_KHAM` chưa cần. `KHONG_DEN` dùng khi lễ tân báo bệnh nhân không đến (trễ quá 30 phút); frontend hiện như đã hủy.
7. OTP: 6 số, sống 10 phút, sai tối đa 5 lần, gửi lại cách nhau 45 giây. Đăng ký phải có OTP đã xác thực. Giai đoạn đầu **in mã ra console backend** thay vì gửi email thật.
8. Vãng lai: tìm hồ sơ theo **đúng họ tên + số điện thoại** (mẹ và con dùng chung số vẫn là 2 hồ sơ).

## Cách làm việc
- Làm đúng phạm vi của bước được giao. Không tự "làm đẹp" phần khác.
- Sau khi sửa: chạy `npm run build` và `npm run lint` trong thư mục vừa sửa, báo kết quả thật.
- Cuối mỗi bước viết 5-10 dòng tiếng Việt đơn giản: đã làm gì, file nào, cách chạy thử, chỗ nào chưa chắc.
- Quota có hạn: đọc ít file nhất có thể, không in lại cả file dài.
