# Các chỗ thiết kế CSDL khác với file Word – cần bạn xác nhận

Mình sửa để khớp giao diện Figma và quy tắc nghiệp vụ. Bạn đọc, chỗ nào không đồng ý thì nói, sửa lại rất nhanh.

| # | Thay đổi | Lý do |
|---|---|---|
| 1 | Giá khám nằm ở bác sĩ (`bac_si.gia_kham`), bỏ bảng `dich_vu` và cột `lich_hen.dich_vu_id` | Figma mỗi bác sĩ 1 giá (50.000 / 60.000 / 70.000), không có chọn dịch vụ |
| 2 | `hoa_don.tien_dich_vu` đổi tên `tien_kham`, và là giá **chụp lại lúc khám** | Đổi giá sau này không làm sai hóa đơn cũ |
| 3 | `benh_nhan`: bỏ `ngay_sinh`, thêm `nam_sinh` và `gioi_tinh` | Giao diện chỉ hỏi năm sinh và giới tính |
| 4 | `benh_nhan` thêm UNIQUE (`ho_ten`, `so_dien_thoai`) | Khám vãng lai nhận ra hồ sơ cũ; mẹ và con dùng chung số điện thoại vẫn là 2 hồ sơ |
| 5 | `bac_si`: bỏ `ho_ten` và `hoat_dong` | Đã có ở `tai_khoan` (`ho_ten`, `trang_thai`), ghi 2 nơi sẽ lệch nhau |
| 6 | Bác sĩ nghỉ việc = khóa tài khoản (không hiện ở trang đặt lịch); chưa có dữ liệu thì xóa hẳn | Tránh chất đống tài khoản rác |
| 7 | Bỏ UNIQUE (`bac_si_id`, `ngay_kham`, `gio_kham`); thay bằng backend đếm tối đa 3 người trong transaction | Đề tài cho 1 khung giờ nhận 3 người, UNIQUE chỉ cho phép 1 |
| 8 | Giữ UNIQUE 1 bệnh nhân không có 2 lịch cùng giờ (`uq_bn_gio`, không tính lịch đã hủy) | Tránh giữ chỗ ảo |
| 9 | Số thứ tự đánh theo **ngày, cả phòng khám** (UNIQUE `ngay_kham` + `so_thu_tu`) | Lễ tân phát số ở quầy chung |
| 10 | `tai_khoan` thêm `lan_dang_nhap_cuoi` | Phân biệt tài khoản lễ tân chưa dùng (xóa được) và đã dùng (chỉ khóa) |
| 11 | OTP dùng 1 bảng `otp_code` cho đăng ký và quên mật khẩu; lưu mã đã băm | Thay cho `reset_token` trong `tai_khoan` |
| 12 | Chuyên khoa mẫu có 5: Nội tổng quát, Nhi, Tai mũi họng, Da liễu, Ngoại | Khớp 5 bác sĩ trong Figma |
| 13 | Thanh toán chỉ có `TIEN_MAT` | Đề tài hiện chỉ thu tiền mặt |

## Bổ sung sau góp ý của thầy (23/11/2026)

| # | Thay đổi | Lý do (câu thầy hỏi) |
|---|---|---|
| 14 | `bac_si` thêm `hoc_vi`, `chuc_vu`, `the_manh`, `so_nam_kinh_nghiem`, `gioi_thieu` | Bệnh nhân bấm vào bác sĩ phải thấy giỏi về gì, chức vụ, danh hiệu |
| 15 | `lich_lam_viec` thành nguồn sinh khung giờ; thêm `trang_thai` (LAM/NGHI) và `ly_do_nghi` | Biết chắc bác sĩ có làm hôm đó; nghỉ đột xuất thì đánh dấu NGHI, hủy lịch và báo bệnh nhân |
| 16 | `lich_hen` thêm `gio_den` | Thứ tự gọi khám theo giờ ưu tiên = giờ hẹn hoặc giờ đến (lấy muộn hơn), không theo thứ tự bấm "đã đến" |
| 17 | `lich_hen` thêm `ly_do_huy` | Biết lịch bị hủy vì bệnh nhân tự hủy hay vì bác sĩ nghỉ |
| 18 | Bệnh nhân đặt xong là chốt, không qua lễ tân | Hệ thống tự kiểm tra: có ca, còn chỗ, không trùng giờ |

Quy trình ngoài đời mà hệ thống dựa vào: thứ 5 hoặc thứ 6 hằng tuần quản trị viên nhắn Zalo cho bác sĩ để chốt lịch tuần sau; bác sĩ nghỉ phải báo trước 1 tuần; quản trị nhập ca vào hệ thống thì bệnh nhân mới đặt được ngày đó.

Đã kiểm tra: file `schema.sql` import sạch (14 bảng); thử chèn dữ liệu cho thấy DB chặn đúng "1 người 2 lịch cùng giờ", cho phép nhiều người cùng 1 khung giờ (phần giới hạn 3 do backend giữ).
