# Bước 2 – Entity (khớp schema.sql)

Đọc `database/schema.sql` (chỉ file này, không đọc frontend). Tạo Entity TypeORM cho **cả 14 bảng**, mỗi module 1 thư mục
`backend/src/<ten-module>/<ten-module>.entity.ts` (tên tiếng Việt không dấu). Nhớ import có đuôi `.js`.

Quy tắc:
- `@Entity('lich_hen')`, `@Column({ name: 'ngay_kham' })`... Tên class và thuộc tính **tiếng Việt không dấu** (`class LichHen`, `ngayKham`), tên cột đúng schema. Thư mục `backend/src/lich-hen/lich-hen.entity.ts`.
- Cột `DATE` và `TIME` dùng kiểu `string` ('2026-10-27', '10:00:00') để khỏi lệch múi giờ.
- Cột `DECIMAL(12,0)`: dùng `transformer` đổi sang `number`.
- Cột sinh tự động `khoa_benh_nhan_gio` (generated column) **không khai báo trong entity** (DB tự lo).
- Quan hệ: `ManyToOne`/`OneToMany`/`OneToOne` đúng theo khóa ngoại. Không dùng `eager`. Không bật `cascade` bừa.
- Enum dùng đúng giá trị trong schema (`DA_DAT`, `CHO_XU_LY`...), khai báo bằng `enum` của TypeScript.
- Chỉ tạo Entity + đăng ký vào module. **Chưa viết controller/service.**

Kiểm tra: viết 1 test Vitest nhỏ (hoặc script) khởi động app và `SELECT COUNT(*)` trên `vai_tro` và `chuyen_khoa` qua repository.
Kết quả mong đợi: 6 vai trò, 5 chuyên khoa. Nếu app báo lỗi cột không tồn tại nghĩa là entity lệch schema – sửa entity, **không sửa schema**.
