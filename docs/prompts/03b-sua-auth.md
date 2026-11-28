# Bước 3b – Sửa module auth sau khi kiểm tra

Chỉ sửa module `auth` (`backend/src/auth/`) và vài file liên quan như nêu dưới. Giữ nguyên phần còn lại. Làm **từng phần**, xong phần nào báo kết quả `npm run build` và `npm run lint` thật rồi dừng. Chỉ làm phần được giao trong tin nhắn.

---
## PHẦN A – Lỗi báo lỗi và kiểm tra dữ liệu vào

1. `auth.controller.ts`: **xóa hàm `xuLyLoi` và mọi `try/catch`** trong controller. Để NestJS tự xử lý lỗi (lỗi bất ngờ của database không được đưa nguyên văn cho người dùng).
2. `auth.service.ts`: thay **mọi** `throw new Error(...)` bằng exception của NestJS, giữ nguyên câu tiếng Việt:
   - dữ liệu nhập sai -> `BadRequestException`
   - trùng tên đăng nhập / Gmail -> `ConflictException`
   - chờ gửi lại OTP -> `HttpException(msg, HttpStatus.TOO_MANY_REQUESTS)`
3. Tạo file `auth.dto.ts` chứa các DTO có decorator của `class-validator` (mỗi trường dùng `@IsString()` và `@MaxLength(...)` phù hợp; `purpose` dùng `@IsIn(['DANG_KY','QUEN_MAT_KHAU'])`). Lý do: `main.ts` bật `whitelist: true`, nên trường nào không có decorator sẽ bị **xóa mất**, làm đăng nhập luôn thất bại. Controller import các DTO từ file này (bỏ các `class ...Dto` đang viết trong controller).
4. Tạo OTP bằng `randomInt` của `'node:crypto'` (`String(randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, '0')`), **không dùng** `Math.random`.
5. Gắn `@Public()` cho `backend/src/kiem-tra.controller.ts` (để `/api/health` không bị chặn khi guard toàn cục bật).
6. Mở `backend/src/app.module.ts`: đảm bảo `JwtAuthGuard` rồi `RolesGuard` được đăng ký làm guard toàn cục (`APP_GUARD`), **đúng thứ tự đó**. Nếu đã có thì để nguyên, chỉ báo lại.

Báo kết quả `npm run build`, `npm run lint`. Rồi dừng.

---
## PHẦN B – Đăng ký an toàn hơn

1. `POST /auth/register` nhận thêm trường `code` (OTP 6 số, thêm vào DTO). Trong `dangKy` gọi `_kiemTraMa(otp, code)` để kiểm tra lại mã: sai thì báo lỗi và tăng `soLanSai` như hiện tại. **Xóa** đoạn comment "không cần verify thêm".
2. Số điện thoại chỉ lưu **10 chữ số** (vd `0901234567`), bỏ phần chèn dấu cách `$1 $2 $3`.
3. Khi đăng ký: nếu đã có hồ sơ `benh_nhan` cùng họ tên + số điện thoại mà `tai_khoan_id` đang NULL (khám vãng lai trước đó) thì **gắn hồ sơ đó vào tài khoản mới** (cập nhật `taiKhoanId`), không tạo hồ sơ mới. Hồ sơ đó đã thuộc tài khoản khác thì `ConflictException`. Vẫn làm trong 1 transaction.
4. `guiOtp` với `QUEN_MAT_KHAU`: chỉ lưu OTP khi email có tài khoản, nhưng vẫn trả **cùng một câu** thành công (không lộ email nào đã đăng ký).
5. Bỏ `as any` trong `auth.service.ts` (dùng lại `vaiTro` đã lấy) và trong `jwt.strategy.ts`.

Báo kết quả `npm run build`, `npm run lint`, `npm run test`. Rồi dừng.
