# Bước 2b – Cập nhật 3 Entity cho khớp cột mới

Database đã được thêm cột mới (file `database/migration-01-lich-lam-viec.sql`, đã chạy xong). Chỉ **thêm thuộc tính** vào 3 entity có sẵn, **không đổi gì khác**, không sửa `schema.sql`.

Nhớ: cột cho phép NULL phải khai báo `type` rõ ràng trong `@Column`, nếu không TypeORM báo lỗi `Data type "Object" is not supported`.

1. `bac-si.entity.ts` – thêm 5 cột (tất cả NULL):
   - `hoc_vi` → `hocVi: string | null` (`type: 'varchar', length: 50`)
   - `chuc_vu` → `chucVu: string | null` (`varchar`, 100)
   - `the_manh` → `theManh: string | null` (`varchar`, 255)
   - `so_nam_kinh_nghiem` → `soNamKinhNghiem: number | null` (`type: 'tinyint', unsigned: true`)
   - `gioi_thieu` → `gioiThieu: string | null` (`varchar`, 500)
2. `lich-lam-viec.entity.ts` – thêm:
   - `trang_thai` → `trangThai: TrangThaiCa` với `export enum TrangThaiCa { LAM = 'LAM', NGHI = 'NGHI' }` (`type: 'enum', enum: TrangThaiCa, default: TrangThaiCa.LAM`)
   - `ly_do_nghi` → `lyDoNghi: string | null` (`varchar`, 255)
3. `lich-hen.entity.ts` – thêm:
   - `gio_den` → `gioDen: string | null` (`type: 'time'`, giữ kiểu chuỗi như `gioKham`)
   - `ly_do_huy` → `lyDoHuy: string | null` (`varchar`, 255)

Kiểm tra: `npm run build`, `npm run lint`, chạy lại test entity, rồi mở `/api/health` vẫn thấy `soBang: 14`.
