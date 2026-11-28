# Bước 8b – Nối frontend: nhân viên

**Chỉ làm khi bước 8a xong và backend bước 5–7 đã chạy.** Làm tương tự 8a, giữ nguyên giao diện.

Trang cần nối (mỗi vai trò làm riêng, xong 1 vai trò thì chạy thử rồi mới sang vai trò kế):
1. Lễ tân: `le-tan/LichHomNay.tsx`, `le-tan/HoSo.tsx`
2. Bác sĩ: `bac-si/KhamBenh.tsx`, `bac-si/DaKham.tsx`
3. Dược sĩ: `duoc-si/DonThuoc.tsx`
4. Thu ngân: `thu-ngan/HoaDon.tsx`
5. Quản trị: `quan-tri/TaiKhoan.tsx`, `DanhMuc.tsx`, `ThongKe.tsx` (thống kê hôm nay lấy từ API; tuần/tháng vẫn là dữ liệu mẫu, giữ dòng ghi chú)

Việc cần làm:
- Mỗi trang: lấy danh sách từ API khi vào trang, gọi lại API sau khi thao tác thành công (không tự sửa dữ liệu cục bộ).
- Thay `RequireRole` bằng kiểm tra dựa trên `GET /auth/me`; vai trò lấy từ backend. Tài khoản bị khóa giữa chừng thì request kế tiếp trả 401 → tự về trang đăng nhập.
- Khi mọi trang đã chạy qua API và đã so khớp với test: **xóa** `localStorage` db (`store/db.ts`), `data/seed.ts`, `resetDemoData`, ngày cố định `TODAY` (thay bằng ngày thật từ `new Date()`), và đặt `VITE_DEMO_TOOLS=false`. Giữ lại `tests/rules.test.ts` hoặc chuyển thành test cho backend nếu muốn.
- Chạy `npm run build` và `npm run lint`, báo kết quả.

Kiểm tra cuối (chạy tay, đủ vòng): bệnh nhân đặt lịch → lễ tân xác nhận đến (số thứ tự) → bác sĩ khám + kê đơn → dược sĩ tính tiền → thu ngân thu tiền → dược sĩ giao thuốc → bệnh nhân xem lịch sử. Admin: tạo bác sĩ mới, thử xóa tài khoản có dữ liệu (phải bị từ chối), khóa tài khoản đang đăng nhập (tab đó phải bị đăng xuất).
