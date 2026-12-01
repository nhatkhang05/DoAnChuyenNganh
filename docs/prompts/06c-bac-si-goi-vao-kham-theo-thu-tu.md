# Bước 6c – Bác sĩ "Gọi vào khám" theo đúng thứ tự hàng chờ

Làm SAU bước 8c (trang bác sĩ đã nối API). **Chỉ làm 6c, xong thì dừng.** Gồm phần A (backend) rồi phần B (giao diện trang bác sĩ). Đọc `AGENTS.md` trước. Giữ phong cách giao diện hiện có.

## Vì sao cần
Hiện bác sĩ bấm vào bệnh nhân nào trong hàng chờ cũng thành "Đang khám", kể cả khi người đứng trước chưa khám. Nhãn "Đang khám" chỉ là nhãn trên màn hình (không lưu DB, tải lại trang là mất). Cần ràng buộc: **chỉ gọi người đứng đầu hàng**, và lưu trạng thái đang khám thật. Trạng thái `DANG_KHAM` đã có sẵn trong DB nhưng chưa dùng.

## PHẦN A – Backend (`backend/src/kham-benh/`, controller `/doctor`, `@Roles('BAC_SI')`)

### A1. POST /doctor/appointments/:id/call (gọi vào khám)
- Chỉ lịch `DA_DEN` của hôm nay thuộc **đúng bác sĩ đang đăng nhập**.
- Chỉ được gọi **người đứng đầu hàng chờ** của bác sĩ đó, tính bằng đúng hàm sắp xếp hàng chờ đang dùng ở `GET /doctor/queue` (`sapXepHangDoi`, các lịch `DA_DEN` trong ngày). Không bắt buộc đã đến giờ hẹn (chỉ ràng buộc thứ tự, để demo không bị kẹt).
- Chỉ được có **một** bệnh nhân `DANG_KHAM` của bác sĩ này trong ngày cùng lúc.
- Chạy trong transaction: khóa theo thứ tự đã dùng cho các thao tác của lịch hẹn (khóa `bac_si` rồi `lich_hen`), cập nhật có điều kiện (`WHERE id = ? AND trang_thai = 'DA_DEN'`).
- Lỗi, đúng chữ: không thấy lịch hoặc không phải của bác sĩ này thì 404 `Không tìm thấy lịch hẹn.`; không phải hôm nay thì 400 `Chỉ gọi được bệnh nhân của hôm nay.`; không còn `DA_DEN` thì 400 `Bệnh nhân này không còn trong hàng chờ.`; không phải đầu hàng thì 409 `Chưa đến lượt bệnh nhân này. Hãy khám theo thứ tự trong hàng chờ.`; đang khám người khác thì 409 `Bạn đang khám một bệnh nhân khác. Hãy hoàn tất khám trước.`
- Trả `{ id, status: 'DANG_KHAM' }`.

### A2. POST /doctor/appointments/:id/skip (bệnh nhân vắng mặt lúc gọi)
- Chỉ lịch `DANG_KHAM` của bác sĩ này, **chưa có bệnh án** (chưa kết thúc khám). Đưa về `DA_DEN` và đặt **giờ đến = bây giờ** để tự xuống cuối hàng (thứ tự ưu tiên là lớn nhất của giờ hẹn và giờ đến). Giữ nguyên số thứ tự.
- Lỗi: không thấy thì 404 `Không tìm thấy lịch hẹn.`; không phải `DANG_KHAM` thì 400 `Chỉ bỏ qua được bệnh nhân đang khám.`
- Trả `{ id, status: 'DA_DEN' }`.

### A3. Sửa các chỗ liên quan
- `GET /doctor/queue` trả cả `DA_DEN` và `DANG_KHAM` của hôm nay, thêm trường `status` (`'waiting'` cho `DA_DEN`, `'examining'` cho `DANG_KHAM`); người `examining` luôn đứng đầu danh sách.
- `POST /doctor/appointments/:id/finish` (kết thúc khám) và `PATCH .../record` (sửa bệnh án trong ngày, vẫn cho lịch `DA_KHAM`): kết thúc khám **chỉ cho lịch `DANG_KHAM`**. Lịch `DA_DEN` thì 400 `Hãy bấm "Gọi vào khám" trước khi ghi bệnh án.`
- Lễ tân: các thao tác sau chỉ nhận `DA_DEN` nên tự bị chặn với lịch `DANG_KHAM`: `undo-arrival`, `cancel-visit` (nếu đã làm bước 5c), `move-late`, `no-show`. Đổi bác sĩ hoặc lý do (`PATCH /reception/appointments/:id`) với lịch `DANG_KHAM` thì 400 `Bệnh nhân đang được khám, không đổi được.` Kiểm tra và sửa nếu thiếu.
- `GET /reception/today` hiển thị `DANG_KHAM` như "đã đến, đang khám" (không biến mất khỏi danh sách). Thống kê (`/admin/stats`) đã tính `DANG_KHAM` vào nhóm đang chờ, kiểm tra lại.
- `GET /appointments/mine` (bệnh nhân): `DANG_KHAM` trả như `arrived`.

### Test (Vitest, repository giả; cập nhật cả `kham-benh.spec.ts`)
- Gọi đầu hàng thành công; gọi người thứ hai bị 409 đúng câu; đang khám người này thì gọi người khác bị 409.
- Bác sĩ khác gọi lịch không phải của mình thì 404; lịch ngày khác thì 400; lịch đã `DANG_KHAM` hoặc `DA_KHAM` thì 400 "không còn trong hàng chờ".
- `skip`: `DANG_KHAM` về `DA_DEN`, giờ đến mới, người đó xuống cuối hàng; người tiếp theo gọi được; lịch không phải `DANG_KHAM` thì 400.
- Kết thúc khám lịch `DA_DEN` bị 400; lịch `DANG_KHAM` thành công như trước (tạo bệnh án, đơn thuốc, hóa đơn).
- `GET /doctor/queue` có `status`, người đang khám đứng đầu.
- Sửa các test 06a đang kết thúc khám trực tiếp từ `DA_DEN`: thêm bước gọi trước.

## PHẦN B – Giao diện trang bác sĩ (`frontend/src/pages/bac-si/KhamBenh.tsx`, `frontend/src/api/bac-si.ts`)
- Thêm hàm API `goiVaoKham(id)` và `boQuaLuot(id)`.
- **Hàng chờ**: hiện nhãn theo `status` của API, không còn tự gắn "Đang khám" cho người đầu hàng hay người vừa bấm. Người `examining` hiện "Đang khám", người `waiting` hiện "Chờ".
- Bệnh nhân đứng đầu hàng chờ (khi bác sĩ chưa khám ai): ở khung bên phải hiện một thẻ nhỏ "Tiếp theo: [Tên], số N" kèm nút **"Gọi vào khám"** (dùng kiểu nút chính hiện có). Chưa gọi thì **không hiện form bệnh án** của bệnh nhân đó. Các bệnh nhân khác trong hàng không bấm để mở được (hiển thị nhạt, `cursor-not-allowed`, có `title` "Chưa đến lượt").
- Khi có người đang khám (`examining`): khung bên phải hiện form bệnh án như hiện tại, kèm nút phụ **"Bệnh nhân vắng mặt, bỏ qua"** (có hỏi xác nhận) gọi `boQuaLuot`. Tải lại trang (F5) thì vẫn thấy đúng người đang khám (lấy từ API).
- Câu lỗi lấy từ backend. Nút có trạng thái "đang xử lý". Sau mỗi thao tác tải lại hàng chờ từ API.
- Khi hàng chờ trống giữ dòng chữ hiện có.

## Kiểm tra cuối
Chạy `npm run build`, `npm run lint`, `npm run test` trong `backend/`, và `npm run build`, `npm run lint`, test của frontend. Báo kết quả thật. Viết 5–10 dòng tiếng Việt đơn giản: đã làm gì, file nào, cách chạy thử (cho hai bệnh nhân vào hàng chờ, bác sĩ chỉ gọi được người đầu; tải lại trang vẫn thấy người đang khám; "bỏ qua" đưa người đó xuống cuối; hoàn tất khám xong người kế tiếp hiện nút "Gọi vào khám"), chỗ nào chưa chắc.
