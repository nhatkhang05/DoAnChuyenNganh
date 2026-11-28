# Bước 7 – Quản trị

Luật: `frontend/src/store/domain/quan-tri.ts` (hàm `accountUsage` trong `selectors.ts`) và các test "admin lock/delete / catalog". Chỉ vai trò ADMIN.

Endpoint:
- `GET  /admin/accounts` – danh sách tài khoản, mỗi dòng có cờ `canDelete` (true khi chưa có dữ liệu nào gắn vào) và lý do nếu không xóa được.
- `POST /admin/accounts` { fullName, username, email, role, ... } – tạo tài khoản nhân viên (LE_TAN, BAC_SI, DUOC_SI, THU_NGAN). Mật khẩu ban đầu `123456` (băm). Tạo vai trò BAC_SI thì tạo luôn dòng `bac_si` (chuyên khoa, `gia_kham`) trong cùng transaction. `GET /admin/accounts/suggest-username?name=` gợi ý tên đăng nhập (bỏ dấu, thêm số nếu trùng).
- `POST /admin/accounts/:id/lock` (bật/tắt khóa). Không tự khóa chính mình. Khóa bác sĩ khi còn lịch `DA_DAT`/`DA_DEN` sắp tới thì từ chối.
- `DELETE /admin/accounts/:id` – **chỉ** khi chưa có dữ liệu liên quan, xét theo vai trò (giống hàm `accountUsage`):
  bệnh nhân/bác sĩ chưa có lịch hẹn nào; dược sĩ chưa có `don_thuoc.duoc_si_id`; thu ngân chưa có `hoa_don.thu_ngan_id`;
  lễ tân chưa từng đăng nhập (`lan_dang_nhap_cuoi` còn NULL). Có dữ liệu thì 409 và nói rõ "chỉ khóa được". Không xóa tài khoản quản trị viên. Xóa bác sĩ thì xóa luôn dòng `bac_si` và `lich_lam_viec` của họ (nếu chưa có lịch hẹn nào; xóa ca trước rồi mới xóa `bac_si`, trong 1 transaction).
- `PATCH /admin/doctors/:id` – sửa chuyên khoa, `gia_kham` và **hồ sơ chuyên môn** (`title`, `position`, `strengths`, `experienceYears`, `intro` ↔ `hoc_vi`, `chuc_vu`, `the_manh`, `so_nam_kinh_nghiem`, `gioi_thieu`). Tạo tài khoản BAC_SI cũng nhận các trường này (không bắt buộc). Xếp ca làm việc nằm ở bước 4b, không làm ở đây.
- `GET/POST/PATCH /admin/medicines`, `POST /admin/medicines/:id/toggle` – thuốc **không xóa**, chỉ ngừng bán / bán lại (`thuoc.con_ban`). Tên thuốc không trùng, giá nguyên 0..100.000.000.
- `GET /admin/stats/today` – số lượt khám, doanh thu (từ hóa đơn `DA_THANH_TOAN` có `ngay_thanh_toan` hôm nay), số thuốc đã giao (theo `ngay_giao`). Tuần/tháng làm sau.

Test Vitest: xóa tài khoản có lịch bị từ chối; xóa tài khoản mới tạo được; khóa bác sĩ còn lịch bị từ chối; sau khi khóa, token cũ của tài khoản đó bị 401 ở request kế tiếp.
