# Bước 7a – Quản trị viên: tài khoản nhân viên và hồ sơ bác sĩ

Làm SAU bước 6b (build, lint, test đều xanh). **Chỉ làm 07a, xong thì dừng.** Thuốc và thống kê nằm ở `07b`. File cũ `docs/prompts/07-quan-tri.md` được 07a và 07b thay thế, đừng chạy file cũ.

Đọc `AGENTS.md` trước (mục "Quy tắc nghiệp vụ cốt lõi" số 3). Luật gốc ở `frontend/src/store/domain/admin.ts` (các hàm `createStaffAccount`, `suggestUsername`, `toggleLock`, `deleteAccount`, `updateDoctor`) và hàm `accountUsage` trong `frontend/src/store/selectors.ts`. **Câu báo lỗi tiếng Việt trong các file đó trả lại đúng chữ.** Bảng theo `database/schema.sql`: `tai_khoan`, `vai_tro`, `bac_si`, `chuyen_khoa`, `benh_nhan`, `lich_hen`, `lich_lam_viec`, `don_thuoc`, `hoa_don`, `thong_bao`, `otp_code`. Đặt tên tiếng Việt không dấu trong code; API và JSON dùng tiếng Anh; mọi đường dẫn bắt đầu bằng `/api`; lỗi trả `{ "message": "câu tiếng Việt" }`.
Đọc ít file nhất có thể. Dùng lại cách băm mật khẩu bcrypt đã có ở bước 03 (đừng cài thêm thư viện), `ThoiGianService`, các entity đã có.

## Kiểm tra trước (chỉ sửa nếu thiếu, báo lại kết quả)
1. Đăng nhập thành công phải ghi `tai_khoan.lan_dang_nhap_cuoi` = giờ hiện tại (luật xóa lễ tân dựa vào cột này). Chưa có thì thêm, kèm 1 test.
2. Tài khoản `LOCKED` bị từ chối **ngay ở request kế tiếp** dù token còn hạn (guard đọc trạng thái trong DB mỗi request, trả 401). Chưa có thì sửa, kèm 1 test.

## Cấu trúc
- Module mới `backend/src/quan-tri/`: `quan-tri.module.ts`, `quan-tri-tai-khoan.controller.ts`, `quan-tri-tai-khoan.service.ts`, `quan-tri.dto.ts`. Đăng ký vào `AppModule`. (Bước 7b sẽ thêm file vào cùng module.)
- Controller: `@Controller('admin')` và `@Roles('ADMIN')` cho cả controller. Đã có `admin/schedules` ở module khác, đừng đụng.
- Mã vai trò trong JSON giống `vai_tro.ma_vai_tro`: `LE_TAN`, `BAC_SI`, `DUOC_SI`, `THU_NGAN`, `BENH_NHAN`, `ADMIN`.

## Quy tắc chung (bắt buộc)
1. Việc **đếm dữ liệu để quyết định xóa hoặc khóa** làm trong transaction, **sau khi khóa dòng** (bác sĩ: khóa dòng `bac_si` trước; vai trò khác: khóa dòng `tai_khoan`). Để lúc đó có người đặt lịch cùng lúc cũng không lọt.
2. Không bao giờ trả `mat_khau_hash`. Không ghi mật khẩu vào log.
3. Tên đăng nhập và email luôn lưu chữ thường. Mật khẩu ban đầu của nhân viên mới là `123456` (băm bcrypt).
4. Ghi nhiều bảng làm trong **một transaction**.

## 1. GET /admin/accounts?role=&q=
Danh sách tài khoản. `role` (nếu có) lọc theo mã vai trò, sai mã thì 400 `Vai trò không hợp lệ.` `q` (nếu có) tìm theo họ tên, tên đăng nhập hoặc email (chứa chuỗi, không phân biệt hoa thường, không phân biệt dấu). Sắp theo vai trò rồi họ tên.
Mỗi dòng: `{ id, fullName, username, email, role, locked, lastLoginAt, canDelete, deleteReason, doctor }`. `doctor` là `null` nếu không phải bác sĩ, còn lại `{ id, specialtyId, specialty, price, title, position, strengths, experienceYears, intro }` (giống `GET /api/doctors`).
`canDelete` và `deleteReason` theo vai trò (giống `accountUsage`, đúng chữ):
- `ADMIN`: không xóa, `Không xóa tài khoản quản trị viên.`
- `BENH_NHAN`: đếm lịch hẹn (mọi trạng thái) của hồ sơ bệnh nhân gắn tài khoản; có thì `Đã có <n> lượt đặt lịch/khám, chỉ có thể khóa.`
- `BAC_SI`: đếm lịch hẹn (mọi trạng thái) của bác sĩ; có thì `Đã có <n> lịch hẹn, chỉ có thể khóa.`
- `DUOC_SI`: đếm `don_thuoc.duoc_si_id`; có thì `Đã xử lý <n> đơn thuốc, chỉ có thể khóa.`
- `THU_NGAN`: đếm `hoa_don.thu_ngan_id`; có thì `Đã thu <n> hóa đơn, chỉ có thể khóa.`
- `LE_TAN`: `lan_dang_nhap_cuoi` khác `NULL` thì `Đã từng đăng nhập làm việc, chỉ có thể khóa.`
- Còn lại: `canDelete = true`, `deleteReason = 'Chưa có dữ liệu nào, có thể xóa.'`
Viết **một hàm dùng chung** để tính `canDelete` (cả danh sách và lúc xóa dùng chung). Với danh sách, đếm bằng truy vấn gộp (`GROUP BY`), không hỏi từng tài khoản một.

## 2. POST /admin/accounts và GET /admin/accounts/suggest-username?name=
**POST** body `{ fullName, username, email, role, specialty?, price?, title?, position?, strengths?, experienceYears?, intro? }`. `role` chỉ nhận `LE_TAN`, `BAC_SI`, `DUOC_SI`, `THU_NGAN`, khác thì 400 `Vai trò không hợp lệ.` (bệnh nhân tự đăng ký, quản trị viên không tạo thêm).
Kiểm tra, **đúng chữ trong `admin.ts`**: họ tên (bỏ tiền tố `BS.` và khoảng trắng thừa) ít hơn 2 ký tự thì 400 `Vui lòng nhập họ và tên nhân viên.`; tên đăng nhập không khớp `^[a-z0-9._]{4,30}$` thì 400 `Tên đăng nhập gồm 4-30 ký tự: chữ thường không dấu, số, dấu chấm hoặc gạch dưới.`; email sai định dạng thì 400 `Địa chỉ Gmail chưa đúng định dạng.`; trùng tên đăng nhập thì 409 `Tên đăng nhập này đã tồn tại.`; trùng email thì 409 `Gmail này đã được dùng cho tài khoản khác.` (gặp `ER_DUP_ENTRY` lúc lưu cũng trả đúng 2 câu 409 này).
Vai trò `BAC_SI` thì bắt buộc: `specialty` là **tên** chuyên khoa đang hoạt động (sai thì 400 `Vui lòng chọn chuyên khoa của bác sĩ.`) và `price` là số nguyên từ 0 đến 100.000.000 (sai thì 400 `Tiền khám phải là số nguyên từ 0 đến 100.000.000.`). Các trường hồ sơ chuyên môn (`title` ≤ 50, `position` ≤ 100, `strengths` ≤ 255, `experienceYears` nguyên từ 0 đến 80, `intro` ≤ 500 ký tự) là tùy chọn, quá dài hoặc sai kiểu thì 400 kèm câu tiếng Việt nói rõ trường nào.
Tạo `tai_khoan` và (nếu là bác sĩ) `bac_si` trong **một transaction**. Trả dòng giống `GET /admin/accounts` (có `canDelete`), mã 201.
**GET suggest-username**: `name` bỏ tiền tố `BS.`, bỏ dấu, lấy từ cuối, dạng `bacsi.<từ cuối>` (chỉ chữ và số, cắt tối đa 26 ký tự), nếu đã tồn tại thì thêm số 2, 3... Trả `{ username }`. Ví dụ `Nguyễn Văn A` ra `bacsi.a`, trùng thì `bacsi.a2`.

## 3. POST /admin/accounts/:id/lock (bật hoặc tắt khóa)
Đảo `ACTIVE` ↔ `LOCKED`. Lỗi, đúng chữ: không có tài khoản thì 404 `Không tìm thấy tài khoản.`; tự khóa mình thì 400 `Bạn không thể tự khóa tài khoản của mình.`; tài khoản quản trị viên thì 400 `Không khóa tài khoản quản trị viên.`
**Khóa bác sĩ** (đang `ACTIVE` sang `LOCKED`): trong transaction, khóa dòng `bac_si` trước, đếm lịch `DA_DAT` hoặc `DA_DEN` có `ngay_kham` từ hôm nay trở đi; nếu có thì 409 `Bác sĩ này còn <n> lịch hẹn chưa khám. Hãy cho khám xong hoặc đổi/hủy các lịch đó trước khi khóa.` Mở khóa thì không cần kiểm tra.
Trả `{ id, locked }`.

## 4. DELETE /admin/accounts/:id
Chỉ xóa khi `canDelete = true` (tính lại trong transaction sau khi khóa dòng, theo quy tắc chung 1). Lỗi: không có thì 404 `Không tìm thấy tài khoản.`; tự xóa mình thì 400 `Bạn không thể tự xóa tài khoản của mình.`; có dữ liệu thì 409 với `deleteReason` ở mục 1 làm câu báo.
Khi xóa được: bác sĩ thì xóa các dòng `lich_lam_viec` của họ rồi dòng `bac_si`; bệnh nhân thì xóa hồ sơ `benh_nhan` gắn tài khoản; mọi vai trò thì xóa `thong_bao` của tài khoản và `otp_code` theo email, cuối cùng xóa `tai_khoan`. Trả `{ id, deleted: true }`.

## 5. PATCH /admin/doctors/:id (`:id` là `bac_si.id`)
Sửa thông tin bác sĩ. Body (gửi trường nào thì sửa trường đó): `{ fullName?, specialty?, price?, title?, position?, strengths?, experienceYears?, intro? }`. Chuỗi rỗng hoặc `null` ở các trường hồ sơ chuyên môn nghĩa là xóa trắng.
Lỗi, đúng chữ: không có bác sĩ thì 404 `Không tìm thấy bác sĩ.`; họ tên dưới 2 ký tự thì 400 `Vui lòng nhập họ tên bác sĩ.`; chuyên khoa không hợp lệ thì 400 `Chuyên khoa không hợp lệ.`; giá sai thì 400 `Tiền khám phải là số nguyên từ 0 đến 100.000.000.`
Họ tên lưu ở `tai_khoan.ho_ten`, còn lại ở `bac_si`: ghi **một transaction**. Đổi giá khám không được đổi hóa đơn cũ (hóa đơn đã chụp `tien_kham`). Trả dòng bác sĩ giống `GET /api/doctors`.

## 6. Việc nhỏ ở `backend/src/lich-hen/lich-hen.service.ts` – `_luuTrongGiaoDich`
Hiện bước kiểm tra bác sĩ bị khóa nằm **ngoài** transaction, nên nếu quản trị viên khóa bác sĩ đúng lúc bệnh nhân đang đặt thì vẫn lọt. Trong transaction, ngay sau khi khóa dòng bác sĩ, đọc lại tài khoản bác sĩ: nếu `LOCKED` thì 400 `Bác sĩ này hiện không nhận lịch. Vui lòng chọn bác sĩ khác.` Thêm 1 test vào `backend/test/dat-lich.spec.ts`.

## Test cần viết (Vitest, không cần MySQL, repository giả như `le-tan.spec.ts`)
File `backend/test/quan-tri-tai-khoan.spec.ts`:
- Danh sách: `canDelete` và `deleteReason` đúng cho từng vai trò (có dữ liệu và chưa có dữ liệu); lọc `role` và `q` (không phân biệt dấu); không có trường mật khẩu.
- Tạo tài khoản: lễ tân thành công; bác sĩ tạo luôn dòng `bac_si`; thiếu chuyên khoa, giá sai, tên đăng nhập sai, email sai, trùng tên đăng nhập, trùng email, vai trò `BENH_NHAN` hoặc `ADMIN` đều bị từ chối đúng câu; lỗi giữa chừng thì không còn dòng ghi dở.
- `suggest-username`: `Nguyễn Văn A` ra `bacsi.a`, trùng thì `bacsi.a2`, trùng nữa thì `bacsi.a3`; có tiền tố `BS.` vẫn đúng.
- Khóa: bác sĩ còn lịch `DA_DAT` hoặc `DA_DEN` từ hôm nay trở đi bị 409; lịch ngày cũ hoặc đã hủy thì không tính; tự khóa mình bị 400; khóa quản trị viên bị 400; mở khóa được.
- Xóa: tài khoản có dữ liệu bị 409 đúng câu; tài khoản mới tạo xóa được (bác sĩ thì mất luôn `bac_si` và `lich_lam_viec`); không xóa quản trị viên; không tự xóa mình.
- Sửa bác sĩ: đổi giá không đổi hóa đơn cũ; sai chuyên khoa hoặc giá bị 400; xóa trắng hồ sơ chuyên môn bằng chuỗi rỗng.
- Sau khi khóa, token cũ của tài khoản đó bị 401 ở request kế tiếp; đăng nhập ghi `lan_dang_nhap_cuoi`.
- Sai vai trò (bác sĩ gọi `/admin/accounts`) thì 403.

Cuối cùng chạy `npm run build`, `npm run lint`, `npm run test` và báo kết quả thật. Viết 5–10 dòng tiếng Việt đơn giản: đã làm gì, file nào, cách chạy thử, chỗ nào chưa chắc.
