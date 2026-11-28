-- =====================================================================
-- MIGRATION 01: thêm cột cho logic mới (ca làm việc, hồ sơ bác sĩ, giờ đến)
-- Dùng cho database ĐÃ TẠO SẴN (đừng chạy schema.sql vì nó xóa database).
-- Cách chạy: phpMyAdmin -> bấm chọn database của bạn (vd quan_ly_phong_kham)
--            -> tab Import (hoặc tab SQL, dán nội dung) -> chạy ĐÚNG 1 LẦN.
-- Chạy lần 2 sẽ báo "Duplicate column name" - không sao, nghĩa là đã chạy rồi.
-- =====================================================================

ALTER TABLE bac_si
  ADD COLUMN hoc_vi             VARCHAR(50)  NULL AFTER gia_kham,
  ADD COLUMN chuc_vu            VARCHAR(100) NULL AFTER hoc_vi,
  ADD COLUMN the_manh           VARCHAR(255) NULL AFTER chuc_vu,
  ADD COLUMN so_nam_kinh_nghiem TINYINT UNSIGNED NULL AFTER the_manh,
  ADD COLUMN gioi_thieu         VARCHAR(500) NULL AFTER so_nam_kinh_nghiem;

ALTER TABLE lich_lam_viec
  ADD COLUMN trang_thai ENUM('LAM','NGHI') NOT NULL DEFAULT 'LAM' AFTER thoi_luong_phut,
  ADD COLUMN ly_do_nghi VARCHAR(255) NULL AFTER trang_thai;

ALTER TABLE lich_hen
  ADD COLUMN gio_den    TIME NULL AFTER so_thu_tu,
  ADD COLUMN ly_do_huy  VARCHAR(255) NULL AFTER ly_do_kham;
