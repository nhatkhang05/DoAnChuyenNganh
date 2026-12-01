# Bước 9b – Giao diện quản trị: nhập và sửa hồ sơ bác sĩ

Làm SAU bước 8d (trang quản trị đã nối API) và nên làm sau 9a. **Chỉ làm 9b, xong thì dừng.** Đọc `AGENTS.md` trước. Giữ phong cách giao diện hiện có (cùng kiểu ô nhập, nút, cửa sổ tạo tài khoản), không đổi phần khác. Không cần sửa backend: API đã có ở bước 7a. Đọc `backend/src/quan-tri/quan-tri.dto.ts` để lấy đúng tên trường và giới hạn độ dài.

Trang cần sửa: `frontend/src/pages/quan-tri/TaiKhoan.tsx` (đọc tên thật trong thư mục) và `frontend/src/api/quan-tri.ts`.

## Việc cần làm
1. **Cửa sổ "Tạo tài khoản nhân viên"**: khi vai trò chọn là **Bác sĩ** (đã có ô chuyên khoa và tiền khám), hiện thêm các ô, thuộc nhóm "Hồ sơ bác sĩ (không bắt buộc)":
   - Học vị / danh hiệu (`title`, tối đa 50 ký tự, ví dụ ThS.BS, BS CKI, PGS.TS.BS),
   - Chức vụ (`position`, tối đa 100),
   - Giỏi nhất về (`strengths`, tối đa 255, ví dụ "Tăng huyết áp, đái tháo đường"),
   - Số năm kinh nghiệm (`experienceYears`, số nguyên 0 đến 80),
   - Giới thiệu (`intro`, ô nhiều dòng, tối đa 500 ký tự).
   Có bộ đếm ký tự cho ô giới thiệu. Ô để trống thì không gửi. Các vai trò khác thì không hiện nhóm này.
2. **Sửa hồ sơ bác sĩ có sẵn**: ở danh sách tài khoản, dòng của bác sĩ có nút "Sửa hồ sơ" (nếu giao diện đã có nút sửa bác sĩ thì dùng chỗ đó). Mở cửa sổ sửa gồm: họ tên, chuyên khoa, tiền khám và 5 ô hồ sơ ở trên, điền sẵn giá trị hiện tại. Lưu gọi `PATCH /admin/doctors/:id` (`:id` là `doctor.id` của dòng, không phải id tài khoản). Xóa trắng một ô hồ sơ thì gửi chuỗi rỗng để xóa nội dung đó. Có ghi chú nhỏ: "Đổi tiền khám chỉ áp dụng cho lượt khám sau, hóa đơn cũ giữ nguyên giá."
3. Kiểm tra ở giao diện đúng giới hạn độ dài và khoảng số; câu lỗi cuối cùng lấy từ backend. Nút có trạng thái "đang xử lý". Sau khi lưu thành công thì tải lại danh sách từ API.
4. Danh sách tài khoản hiện thêm dưới tên bác sĩ một dòng nhỏ "Học vị – Chức vụ" nếu có (không làm lệch bố cục).

## Kiểm tra cuối
`npm run build`, `npm run lint` và test của frontend, báo kết quả thật. Viết 5–10 dòng tiếng Việt đơn giản: đã làm gì, file nào, cách chạy thử (đăng nhập `admin`, tạo bác sĩ mới có đủ hồ sơ rồi đăng nhập `benhnhan` chỉ chuột vào bác sĩ đó phải thấy hồ sơ; sửa hồ sơ, xóa trắng một ô, đổi tiền khám), chỗ nào chưa chắc.
