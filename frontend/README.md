# Frontend – Hệ thống đặt lịch và quản lý quy trình khám bệnh

React + TypeScript + Tailwind CSS + Vite.

Hiện tại chạy **chưa có backend**. Dữ liệu mẫu được giữ trong trình duyệt (localStorage), nên bạn thao tác thử
được cả quy trình: đặt lịch → lễ tân → bác sĩ → dược sĩ → thu ngân. Khi có backend, chỉ cần thay phần lưu
dữ liệu bằng gọi API (xem `docs/prompts/` ở thư mục gốc đồ án).

## Cách chạy

Cần Node.js 20.19 trở lên. Mở Terminal tại thư mục `frontend`:

```bash
npm install
npm run dev
```

Mở http://localhost:5173

| Lệnh | Việc làm |
|---|---|
| `npm run dev` | Chạy để lập trình |
| `npm run build` | Kiểm tra kiểu + đóng gói |
| `npm run lint` | Soi lỗi code |
| `npm run test:rules` | Chạy 20 bài kiểm tra luật nghiệp vụ (không cần mở trình duyệt) |

## File `.env`

Sao chép `.env.example` thành `.env`.

- `VITE_API_URL`: địa chỉ backend (dùng khi nối API).
- `VITE_DEMO_TOOLS`: `true` thì trang đăng nhập có sẵn nút tài khoản dùng thử và nút khôi phục dữ liệu mẫu. **Khi nộp bài đặt `false`.**

## Tài khoản dùng thử (mật khẩu đều là `123456`)

| Vai trò | Tên đăng nhập |
|---|---|
| Bệnh nhân | `benhnhan` |
| Lễ tân | `letan` |
| Bác sĩ | `bacsi` (và `bacsi.nhi`, `bacsi.tmh`, `bacsi.dalieu`, `bacsi.ngoai`) |
| Dược sĩ | `duocsi` |
| Thu ngân | `thungan` |
| Quản trị | `admin` |

Mỗi tab trình duyệt giữ 1 người đăng nhập riêng, nên có thể mở nhiều tab (mỗi tab 1 vai trò) để xem dữ liệu chạy qua lại.

## Cấu trúc thư mục

```
src/
  pages/        Mỗi vai trò 1 thư mục: benh-nhan, le-tan, bac-si, duoc-si, thu-ngan, quan-tri
  components/   Phần giao diện dùng chung (layout, form, ô nhập OTP...)
  store/
    domain/     LUẬT NGHIỆP VỤ: mỗi file là 1 nhóm việc (booking, clinical, billing...).
                Mỗi hàm nhận dữ liệu cũ + thông tin nhập, trả về dữ liệu mới hoặc câu báo lỗi.
    ClinicContext.tsx   Gọi các luật ở trên rồi lưu lại
    db.ts       Đọc / ghi localStorage
  data/         Dữ liệu mẫu
  config.ts     Hằng số (mỗi khung giờ tối đa 3 người, giờ khám...)
tests/rules.test.ts     Kiểm tra luật nghiệp vụ
```

Muốn hiểu 1 chức năng: mở file trong `store/domain/` — đó là nơi quyết định "được hay không được".
Trang trong `pages/` chỉ hiển thị và gọi hàm.

## Các luật chính

- Mỗi khung giờ của 1 bác sĩ nhận tối đa 3 người. Một bệnh nhân không đặt 2 lịch cùng ngày cùng giờ.
- Tài khoản đã có dữ liệu (lịch hẹn, bệnh án...) thì **chỉ khóa**, không xóa. Tài khoản chưa có dữ liệu thì xóa được.
- Khóa bác sĩ bị chặn nếu bác sĩ còn lịch sắp tới chưa khám.
- Giá khám và giá thuốc được lưu lại lúc khám, sau này đổi giá không làm sai hóa đơn cũ.
- Thu ngân chỉ thu tiền khi dược sĩ đã tính xong tiền thuốc. Dược sĩ chỉ giao thuốc sau khi đã thanh toán.
- Hiện chỉ bật thanh toán tiền mặt.
- Mã OTP (đăng ký, quên mật khẩu): 6 số, hết hạn sau 10 phút, sai 5 lần thì bị khóa mã, gửi lại sau 45 giây.
  Bản demo hiện mã ngay trên màn hình vì chưa gửi email thật.

## Chưa làm

- Nối backend và cơ sở dữ liệu MySQL.
- Quản lý lịch làm việc của bác sĩ (bảng `lich_lam_viec` đã có trong `schema.sql`).
- Chuông thông báo, trạng thái "không đến", admin đặt lại mật khẩu cho người khác.
- Thống kê 7 ngày / 30 ngày đang là số mẫu (thống kê hôm nay tính từ dữ liệu thật).
- Ngày "hôm nay" trong bản demo cố định là 26/10/2026 (`TODAY` trong `config.ts`) để dữ liệu mẫu luôn khớp.
