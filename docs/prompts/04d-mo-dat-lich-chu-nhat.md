# Bước 4d – Lịch tuần sau chỉ mở đặt vào Chủ nhật

Làm SAU bước 4c, khi build, lint, test đều xanh.
Đặt tên theo AGENTS.md (tiếng Việt không dấu trong code, API và JSON dùng tiếng Anh).

## Quy tắc thực tế của phòng khám (để hiểu vì sao làm vậy)
- Thứ 5 và thứ 6 hằng tuần: bác sĩ báo lịch nghỉ, quản trị viên chốt lịch làm việc của tuần sau.
- Đến **Chủ nhật** thì lịch của tuần kế tiếp (thứ Hai đến Chủ nhật) mới **mở cho bệnh nhân đặt**.
- Quản trị viên vẫn có thể tạo ca sớm hơn (thứ 5, thứ 6), nhưng bệnh nhân chưa đặt được cho tới khi đến Chủ nhật.
- Bác sĩ nghỉ có báo trước: quản trị viên chỉ việc **không xếp ca** đó, nên không có gì để hủy hay báo ai.
- Bác sĩ nghỉ đột xuất (sau khi ca đã mở và có người đặt): dùng chức năng "Nghỉ đột xuất" đã làm ở bước 4b.

## Cách tính ngày đặt xa nhất
Tuần tính từ thứ Hai đến Chủ nhật, theo giờ địa phương và dùng `ThoiGianService.homNay()`.
- Hôm nay là thứ Hai đến thứ Bảy: ngày xa nhất = **Chủ nhật của tuần này**.
- Hôm nay là Chủ nhật: ngày xa nhất = **Chủ nhật của tuần kế tiếp** (hôm nay + 7 ngày).

Ví dụ (chạy làm test):
| Hôm nay | Ngày xa nhất |
|---|---|
| Chủ nhật 2026-11-29 | Chủ nhật 2026-12-06 |
| Thứ Hai 2026-11-30 | Chủ nhật 2026-12-06 |
| Thứ Tư 2026-12-02 | Chủ nhật 2026-12-06 |
| Thứ Bảy 2026-12-05 | Chủ nhật 2026-12-06 |
| Chủ nhật 2026-12-06 | Chủ nhật 2026-12-13 |
| Chủ nhật 2026-12-27 | Chủ nhật 2027-01-03 (qua năm mới) |

## Việc cần làm
1. `backend/src/dung-chung/quy-tac-lich.ts`: thêm hàm thuần `ngayDatToiDa(homNay: string): string` (vào và ra dạng `YYYY-MM-DD`, không phụ thuộc múi giờ máy). Thêm test cho đủ 6 ví dụ trên vào `backend/test/quy-tac-lich.spec.ts`.
2. `backend/src/lich-hen/lich-hen.service.ts`, hàm `_kiemTraTruocKhi`: bỏ quy tắc "trong vòng 14 ngày" (hằng số `SO_NGAY_DAT_TOI_DA`), thay bằng `ngayDatToiDa`. Đặt sau ngày xa nhất thì ném `BadRequestException('Lịch tuần sau sẽ mở đặt vào Chủ nhật. Vui lòng chọn ngày sớm hơn.')`. Cập nhật các test cũ về "quá 14 ngày" cho khớp.
3. `backend/src/bac-si/bac-si.service.ts`:
   - `GET /doctors/:id/slots`: ngày sau ngày xa nhất thì mọi khung có `bookable: false`, và thêm trường `bookingOpen: boolean` (false khi chưa mở đặt) để giao diện ghi "Chưa mở đặt, mở vào Chủ nhật".
   - `GET /doctors?date=`: ngày chưa mở thì `freeSpots` = 0.
4. Thêm `GET /appointments/window` (mọi người đã đăng nhập) trả `{ today: 'YYYY-MM-DD', lastBookableDate: 'YYYY-MM-DD' }` để giao diện biết cho chọn ngày tới đâu. Đặt route này trước các route có `:id`.
5. Không đổi: tạo ca, sao chép tuần, nghỉ đột xuất (quản trị vẫn tạo được ca ở các tuần sau).
6. Cập nhật tài liệu: tìm "14 ngày" trong `AGENTS.md` và `docs/prompts/` rồi sửa thành quy tắc mới (tuần sau mở đặt vào Chủ nhật; thứ 5 và thứ 6 là lúc bác sĩ báo nghỉ, quản trị chốt lịch).

## Test cần thêm (Vitest)
- `ngayDatToiDa` đúng 6 ví dụ ở trên.
- Đặt lịch vào ngày sau ngày xa nhất bị từ chối (400); đúng ngày xa nhất thì đặt được.
- `GET /doctors/:id/slots` ngày chưa mở: `bookingOpen: false`, mọi khung `bookable: false`.
- Chủ nhật đặt được tuần sau; thứ Tư thì chưa đặt được tuần sau.

Cuối cùng chạy `npm run build`, `npm run lint`, `npm run test`.

## Ghi chú khi thử và khi demo
- Muốn thử như đang là Chủ nhật, thêm tạm vào `backend/.env` dòng `GIO_GIA_LAP=2026-12-06T10:00:00` rồi khởi động lại backend. Thử xong **xóa dòng này**.
