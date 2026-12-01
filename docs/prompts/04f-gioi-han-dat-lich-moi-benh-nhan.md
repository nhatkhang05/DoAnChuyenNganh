# Bước 4f – Giới hạn số lịch mỗi bệnh nhân được đặt (chống đặt tràn)

Làm lúc nào cũng được sau bước 04e (backend build, lint, test xanh). **Chỉ làm 4f, xong thì dừng.** Chỉ làm **backend**, giao diện không đổi (câu báo lỗi hiện qua cách đã có).

Đọc `AGENTS.md` trước. Làm trong `backend/src/lich-hen/` (`lich-hen.service.ts`, hàm đặt lịch và đổi lịch trong `_luuTrongGiaoDich` hoặc tương đương). Hằng số đặt cạnh các hằng số quy tắc lịch đã có (`SLOT_CAPACITY`...). Câu báo lỗi đúng chữ. Lỗi trả `{ "message": "..." }`, mã 409. Đọc ít file nhất có thể.

## Vì sao cần
Hiện một bệnh nhân đặt được nhiều khung giờ của cùng một bác sĩ trong một ngày (ví dụ 13:30, 14:00, 14:30, 15:00... đều với cùng bác sĩ), chiếm chỗ của người khác.

## Ba giới hạn (hằng số, dễ đổi)
- `TOI_DA_LICH_CUNG_BAC_SI_MOI_NGAY = 1`: cùng bác sĩ, cùng ngày. Vượt thì 409 `Bạn đã có lịch với bác sĩ này trong ngày. Mỗi ngày chỉ đặt tối đa 1 lịch với cùng một bác sĩ.`
- `TOI_DA_LICH_MOI_NGAY = 2`: mọi bác sĩ, cùng ngày. Vượt thì 409 `Mỗi ngày bạn chỉ đặt tối đa 2 lịch khám.`
- `TOI_DA_LICH_SAP_TOI = 5`: tổng lịch `DA_DAT` có ngày khám từ hôm nay trở đi. Vượt thì 409 `Bạn đang có 5 lịch chưa khám. Hãy khám hoặc hủy bớt trước khi đặt thêm.` (số 5 trong câu lấy từ hằng số).

Các lịch tính vào giới hạn: mọi trạng thái **trừ** `DA_HUY` và `KHONG_DEN` (lịch `DA_DAT`, `DA_DEN`, `DANG_KHAM`, `DA_KHAM` đều tính cho hai luật theo ngày; luật tổng sắp tới chỉ đếm `DA_DAT`).

## Cách làm
1. Áp dụng cho **đặt lịch** (`POST /appointments`) **và đổi lịch** (`PATCH /appointments/:id`). Khi đổi lịch thì **bỏ lịch đang đổi ra khỏi phép đếm** (đổi sang giờ khác của cùng bác sĩ trong ngày là hợp lệ, không bị tính là lịch thứ hai).
2. Thứ tự kiểm tra: đủ chỗ 3 người của khung giờ vẫn kiểm tra như hiện nay; thứ tự câu lỗi giữa các luật: trùng giờ (đã có) → cùng bác sĩ cùng ngày → mỗi ngày → tổng sắp tới → khung giờ đã đủ.
3. **Chạy trong transaction hiện có**, **sau khi khóa dòng `bac_si`** như cũ. Để hai yêu cầu cùng lúc của cùng một bệnh nhân (khác bác sĩ) không lọt, **sau khóa `bac_si`** khóa thêm dòng `benh_nhan` của người đặt (`pessimistic_write`) rồi mới đếm. Thứ tự khóa luôn là `bac_si` rồi `benh_nhan` rồi `lich_hen`, không đảo. Phép đếm phải chạy **sau** khi lấy các khóa, và trong transaction đó không có truy vấn đọc thường nào trước khóa.
4. Tách phần tính "có vượt giới hạn không" thành **hàm thuần** trong `backend/src/dung-chung/quy-tac-lich.ts` (nhận số đếm, trả câu lỗi hoặc `null`) để test dễ.
5. Lễ tân đăng ký vãng lai (`POST /reception/walk-ins`) **không áp dụng** các giới hạn này.

## Test cần viết (Vitest, repository giả)
- Đặt lịch thứ hai cùng bác sĩ cùng ngày: bị 409 đúng câu; khác ngày thì được.
- Đặt lịch thứ ba cùng ngày (khác bác sĩ): bị 409 đúng câu; lịch thứ hai khác bác sĩ thì được.
- Có 5 lịch `DA_DAT` sắp tới thì lịch thứ 6 bị 409; hủy một lịch rồi đặt lại thì được.
- Lịch `DA_HUY` và `KHONG_DEN` không tính; lịch đã qua ngày (`ngay_kham` trước hôm nay) không tính vào luật tổng sắp tới.
- Đổi lịch sang giờ khác của cùng bác sĩ trong ngày: được (không tính chính nó); đổi sang bác sĩ thứ hai trong ngày thì kiểm tra theo luật ngày.
- Hai yêu cầu đặt song song của cùng một bệnh nhân (hai bác sĩ khác nhau, cùng ngày, đã có 1 lịch): chỉ một yêu cầu thành công (test bằng mô phỏng như các test song song đã có).
- Các test cũ của `dat-lich` phải vẫn xanh (nếu test cũ đặt nhiều lịch cùng bác sĩ cùng ngày thì chỉnh dữ liệu test, báo lại).

Cuối cùng chạy `npm run build`, `npm run lint`, `npm run test` trong `backend/` và báo kết quả thật. Viết 5–10 dòng tiếng Việt đơn giản: đã làm gì, file nào, cách thử bằng giao diện (đặt 2 lịch cùng bác sĩ cùng ngày), chỗ nào chưa chắc.
