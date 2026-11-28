-- =====================================================================
-- DỮ LIỆU MẪU ĐỂ CHẠY THỬ / BÁO CÁO (tất cả đều là dữ liệu minh họa tự đặt, KHÔNG phải người thật)
-- Cách chạy: sau khi đã có 14 bảng -> phpMyAdmin -> chọn database -> Import file này (1 lần).
-- Mọi tài khoản có mật khẩu 123456 (đã băm bcrypt, không lưu mật khẩu thô).
-- Ca làm việc được sinh theo ngày thật: từ hôm nay đến 13 ngày sau, nên chạy ngày nào cũng có ca để đặt.
-- =====================================================================

SET NAMES utf8mb4;
SET @mk = '$2b$10$yC6Tc.05pQC0anYsmfhMAefmWTBd8lTXTqzJuRSuiMd..wtAoBKDq';

-- ---- Tài khoản -------------------------------------------------------
INSERT INTO tai_khoan (vai_tro_id, ten_dang_nhap, mat_khau_hash, email, ho_ten) VALUES
 ((SELECT id FROM vai_tro WHERE ma_vai_tro='BENH_NHAN'), 'benhnhan',     @mk, 'nguyenvanan@gmail.com',     'Nguyễn Văn An'),
 ((SELECT id FROM vai_tro WHERE ma_vai_tro='LE_TAN'),    'letan',        @mk, 'letan@phongkham.vn',        'Lê Thị Lan'),
 ((SELECT id FROM vai_tro WHERE ma_vai_tro='DUOC_SI'),   'duocsi',       @mk, 'duocsi@phongkham.vn',       'Hoàng Thị Hoa'),
 ((SELECT id FROM vai_tro WHERE ma_vai_tro='THU_NGAN'),  'thungan',      @mk, 'thungan@phongkham.vn',      'Phan Thị Phương'),
 ((SELECT id FROM vai_tro WHERE ma_vai_tro='ADMIN'),     'admin',        @mk, 'admin@phongkham.vn',        'Quản trị viên'),
 ((SELECT id FROM vai_tro WHERE ma_vai_tro='BAC_SI'),    'bacsi',        @mk, 'bacsi@phongkham.vn',        'Nguyễn Minh Anh'),
 ((SELECT id FROM vai_tro WHERE ma_vai_tro='BAC_SI'),    'bacsi.noi2',   @mk, 'bacsi.noi2@phongkham.vn',   'Võ Thanh Tùng'),
 ((SELECT id FROM vai_tro WHERE ma_vai_tro='BAC_SI'),    'bacsi.nhi',    @mk, 'bacsi.nhi@phongkham.vn',    'Trần Quốc Bảo'),
 ((SELECT id FROM vai_tro WHERE ma_vai_tro='BAC_SI'),    'bacsi.tmh',    @mk, 'bacsi.tmh@phongkham.vn',    'Lê Thu Hà'),
 ((SELECT id FROM vai_tro WHERE ma_vai_tro='BAC_SI'),    'bacsi.dalieu', @mk, 'bacsi.dalieu@phongkham.vn', 'Phạm Đức Long'),
 ((SELECT id FROM vai_tro WHERE ma_vai_tro='BAC_SI'),    'bacsi.ngoai',  @mk, 'bacsi.ngoai@phongkham.vn',  'Đặng Hữu Phúc');

-- Hồ sơ bệnh nhân của tài khoản 'benhnhan'
INSERT INTO benh_nhan (tai_khoan_id, ho_ten, nam_sinh, gioi_tinh, so_dien_thoai)
SELECT id, 'Nguyễn Văn An', 1995, 'NAM', '0901234567' FROM tai_khoan WHERE ten_dang_nhap = 'benhnhan';

-- ---- Hồ sơ bác sĩ (có thông tin chuyên môn) --------------------------------
-- Nội tổng quát có 2 bác sĩ để demo "bác sĩ này không có ca thì gợi ý bác sĩ cùng chuyên khoa".
INSERT INTO bac_si (tai_khoan_id, chuyen_khoa_id, gia_kham, hoc_vi, chuc_vu, the_manh, so_nam_kinh_nghiem, gioi_thieu)
SELECT t.id, ck.id, x.gia, x.hoc_vi, x.chuc_vu, x.the_manh, x.nam, x.gioi_thieu
FROM (
  SELECT 'bacsi' u, 'Nội tổng quát' ck, 50000 gia, 'ThS.BS' hoc_vi, 'Trưởng khoa Nội tổng quát' chuc_vu,
         'Tăng huyết áp, đái tháo đường, rối loạn tiêu hóa' the_manh, 12 nam,
         'Khám và theo dõi bệnh mạn tính ở người lớn, ưu tiên tư vấn lối sống và dùng thuốc an toàn.' gioi_thieu
  UNION ALL SELECT 'bacsi.noi2','Nội tổng quát',50000,'BS CKI','Bác sĩ điều trị',
         'Đau đầu, mất ngủ, bệnh hô hấp thông thường',7,'Tận tâm, giải thích kỹ cho bệnh nhân lớn tuổi.'
  UNION ALL SELECT 'bacsi.nhi','Nhi',50000,'BS CKI','Bác sĩ điều trị Nhi',
         'Hô hấp trẻ em, sốt siêu vi, dinh dưỡng trẻ nhỏ',9,'Nhiều kinh nghiệm khám trẻ từ sơ sinh đến 15 tuổi.'
  UNION ALL SELECT 'bacsi.tmh','Tai mũi họng',60000,'BS CKII','Phó khoa Tai mũi họng',
         'Viêm xoang, viêm họng mạn, viêm tai giữa',15,'Có kinh nghiệm nội soi tai mũi họng.'
  UNION ALL SELECT 'bacsi.dalieu','Da liễu',60000,'ThS.BS','Bác sĩ điều trị Da liễu',
         'Viêm da cơ địa, mụn trứng cá, nấm da',8,'Điều trị các bệnh da thường gặp, tư vấn chăm sóc da.'
  UNION ALL SELECT 'bacsi.ngoai','Ngoại',70000,'BS CKII','Trưởng khoa Ngoại',
         'Tiểu phẫu, u mỡ, nang bã đậu, vết thương phần mềm',18,'Thực hiện tiểu phẫu ngoại trú an toàn.'
) x
JOIN tai_khoan t ON t.ten_dang_nhap = x.u
JOIN chuyen_khoa ck ON ck.ten_chuyen_khoa = x.ck;

-- ---- Ca làm việc: 14 ngày kể từ hôm nay ------------------------------------
-- Mỗi ngày 2 ca (sáng 08:00-11:30, chiều 13:30-16:00), mỗi khung 30 phút; Chủ nhật nghỉ.
-- Cố ý để: bác sĩ Nguyễn Minh Anh không có ca thứ Ba, bác sĩ Đặng Hữu Phúc không có ca thứ Tư
-- (để demo trường hợp "bác sĩ bận hôm đó -> gợi ý bác sĩ khác cùng chuyên khoa").
INSERT INTO lich_lam_viec (bac_si_id, ngay, gio_bat_dau, gio_ket_thuc, thoi_luong_phut)
WITH RECURSIVE ngay_lam AS (
  SELECT CURDATE() AS ngay
  UNION ALL
  SELECT ngay + INTERVAL 1 DAY FROM ngay_lam WHERE ngay < CURDATE() + INTERVAL 13 DAY
),
ca AS (
  SELECT '08:00:00' AS bd, '11:30:00' AS kt
  UNION ALL SELECT '13:30:00', '16:00:00'
)
SELECT b.id, n.ngay, c.bd, c.kt, 30
FROM bac_si b
JOIN tai_khoan t ON t.id = b.tai_khoan_id
CROSS JOIN ngay_lam n
CROSS JOIN ca c
WHERE DAYOFWEEK(n.ngay) <> 1
  AND NOT (t.ten_dang_nhap = 'bacsi'      AND DAYOFWEEK(n.ngay) = 3)
  AND NOT (t.ten_dang_nhap = 'bacsi.ngoai' AND DAYOFWEEK(n.ngay) = 4);
