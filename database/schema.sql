-- =====================================================================
-- CSDL: Hệ thống đặt lịch và quản lý quy trình khám bệnh (MySQL 8.x)
-- Chạy được trên MySQL của Wampserver (8.4.x) qua phpMyAdmin > Import
-- =====================================================================

DROP DATABASE IF EXISTS phong_kham;
CREATE DATABASE phong_kham CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE phong_kham;

-- ---------------------------------------------------------------------
-- 1. TÀI KHOẢN & XÁC THỰC
-- ---------------------------------------------------------------------
CREATE TABLE vai_tro (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  ma_vai_tro  VARCHAR(20) NOT NULL UNIQUE,   -- dùng cho Guards của NestJS
  ten_vai_tro VARCHAR(50) NOT NULL
);

CREATE TABLE tai_khoan (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  vai_tro_id     INT NOT NULL,
  ten_dang_nhap  VARCHAR(50)  NOT NULL UNIQUE,
  mat_khau_hash  VARCHAR(255) NOT NULL,           -- Bcrypt
  email          VARCHAR(100) NOT NULL UNIQUE,
  ho_ten         VARCHAR(100) NOT NULL,           -- để hiển thị tên lễ tân, dược sĩ, thu ngân...
  trang_thai     ENUM('ACTIVE','LOCKED') NOT NULL DEFAULT 'ACTIVE',  -- LOCKED: không đăng nhập được; bác sĩ LOCKED thì ẩn khỏi trang đặt lịch
  lan_dang_nhap_cuoi DATETIME NULL,               -- NULL = chưa từng đăng nhập (dùng cho luật xóa / khóa tài khoản)
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tk_vai_tro FOREIGN KEY (vai_tro_id) REFERENCES vai_tro(id)
);

-- Mã OTP dùng chung cho ĐĂNG KÝ (chưa có tài khoản) và QUÊN MẬT KHẨU.
-- Thay cho reset_token / token_expiry trong bảng tai_khoan.
CREATE TABLE otp_code (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  email       VARCHAR(100) NOT NULL,
  loai        ENUM('DANG_KY','QUEN_MAT_KHAU') NOT NULL,
  ma_hash     VARCHAR(255) NOT NULL,              -- OTP 6 số, lưu dạng băm
  het_han     DATETIME NOT NULL,                  -- hiệu lực 10 phút
  so_lan_sai  TINYINT NOT NULL DEFAULT 0,         -- chặn dò mã (sai 5 lần thì vô hiệu)
  da_dung     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_otp_email_loai (email, loai)
);

-- ---------------------------------------------------------------------
-- 2. DANH MỤC
-- ---------------------------------------------------------------------
CREATE TABLE chuyen_khoa (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  ten_chuyen_khoa  VARCHAR(100) NOT NULL UNIQUE,
  hoat_dong        BOOLEAN NOT NULL DEFAULT TRUE   -- FALSE = ngưng dùng (không xóa)
);

CREATE TABLE benh_nhan (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  tai_khoan_id   INT NULL UNIQUE,                  -- NULL = khách vãng lai; 1 tài khoản chỉ 1 hồ sơ
  ho_ten         VARCHAR(100) NOT NULL,
  nam_sinh       SMALLINT NULL CHECK (nam_sinh BETWEEN 1900 AND 2100),   -- giao diện chỉ hỏi năm sinh; khám vãng lai có thể bỏ trống
  gioi_tinh      ENUM('NAM','NU') NULL,
  so_dien_thoai  VARCHAR(15)  NOT NULL,
  cccd           VARCHAR(12)  NULL UNIQUE,         -- nhiều NULL vẫn hợp lệ
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- Cùng họ tên + cùng số điện thoại = cùng 1 hồ sơ. Mẹ và con dùng chung số điện thoại vẫn tách được vì khác họ tên.
  CONSTRAINT uq_bn_ten_sdt UNIQUE (ho_ten, so_dien_thoai),
  CONSTRAINT fk_bn_tk FOREIGN KEY (tai_khoan_id) REFERENCES tai_khoan(id)
);

CREATE TABLE bac_si (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  tai_khoan_id    INT NOT NULL UNIQUE,
  chuyen_khoa_id  INT NOT NULL,
  gia_kham        DECIMAL(12,0) NOT NULL CHECK (gia_kham >= 0),   -- tiền khám theo từng bác sĩ (đúng như Figma: 50.000 / 60.000 / 70.000)
  -- Hồ sơ chuyên môn: hiện khi bệnh nhân bấm vào bác sĩ để xem.
  hoc_vi              VARCHAR(50)  NULL,                          -- danh hiệu: ThS.BS, BS CKI, BS CKII, PGS.TS.BS...
  chuc_vu             VARCHAR(100) NULL,                          -- chức vụ: Trưởng khoa, Phó khoa, Bác sĩ điều trị...
  the_manh            VARCHAR(255) NULL,                          -- giỏi nhất về bệnh / kỹ thuật nào
  so_nam_kinh_nghiem  TINYINT UNSIGNED NULL,
  gioi_thieu          VARCHAR(500) NULL,
  -- Họ tên lấy từ tai_khoan.ho_ten, trạng thái nghỉ việc lấy từ tai_khoan.trang_thai: không ghi 2 nơi để khỏi lệch.
  CONSTRAINT fk_bs_tk FOREIGN KEY (tai_khoan_id)   REFERENCES tai_khoan(id),
  CONSTRAINT fk_bs_ck FOREIGN KEY (chuyen_khoa_id) REFERENCES chuyen_khoa(id)
);

CREATE TABLE thuoc (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  ten_thuoc  VARCHAR(150) NOT NULL,
  don_vi     VARCHAR(30)  NOT NULL,
  gia        DECIMAL(12,0) NOT NULL CHECK (gia >= 0),
  con_ban    BOOLEAN NOT NULL DEFAULT TRUE         -- FALSE = ngừng bán (không quản lý tồn kho)
);

-- Ca làm việc do QUẢN TRỊ VIÊN xếp theo tuần (cuối tuần trước báo qua Zalo, bác sĩ xin nghỉ phải báo trước 1 tuần).
-- Đây là nguồn duy nhất để sinh ra các khung giờ cho bệnh nhân đặt: ngày nào chưa có ca thì chưa đặt được.
-- Ví dụ 1 ngày 2 ca: 08:00-11:30 và 13:30-16:00, mỗi khung 30 phút -> 7 khung sáng + 5 khung chiều.
CREATE TABLE lich_lam_viec (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  bac_si_id       INT NOT NULL,
  ngay            DATE NOT NULL,
  gio_bat_dau     TIME NOT NULL,
  gio_ket_thuc    TIME NOT NULL,
  thoi_luong_phut INT  NOT NULL CHECK (thoi_luong_phut > 0),
  trang_thai      ENUM('LAM','NGHI') NOT NULL DEFAULT 'LAM',   -- NGHI: bác sĩ nghỉ đột xuất, các lịch đã đặt trong ca bị hủy và báo bệnh nhân
  ly_do_nghi      VARCHAR(255) NULL,
  CONSTRAINT chk_llv_gio CHECK (gio_ket_thuc > gio_bat_dau),
  CONSTRAINT uq_llv UNIQUE (bac_si_id, ngay, gio_bat_dau),
  CONSTRAINT fk_llv_bs FOREIGN KEY (bac_si_id) REFERENCES bac_si(id)
);

-- ---------------------------------------------------------------------
-- 3. LỊCH HẸN
-- ---------------------------------------------------------------------
CREATE TABLE lich_hen (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  benh_nhan_id  INT NOT NULL,
  bac_si_id     INT NOT NULL,
  ngay_kham     DATE NOT NULL,
  gio_kham      TIME NOT NULL,
  so_thu_tu     INT NULL,                            -- cấp khi lễ tân xác nhận đến; đánh số theo NGÀY cho cả phòng khám, mỗi ngày bắt đầu lại từ 1. Chỉ là "vé", KHÔNG quyết định thứ tự gọi khám
  gio_den       TIME NULL,                           -- giờ lễ tân bấm "đã đến". Thứ tự gọi khám = giờ ưu tiên = GREATEST(gio_kham, gio_den). Xem câu truy vấn thứ tự gọi khám ở dưới
  loai_dat      ENUM('ONLINE','VANG_LAI') NOT NULL DEFAULT 'ONLINE',
  ly_do_kham    VARCHAR(255) NULL,
  ly_do_huy     VARCHAR(255) NULL,                   -- vd "Bác sĩ nghỉ đột xuất", "Bệnh nhân tự hủy"
  trang_thai    ENUM('DA_DAT','DA_DEN','DANG_KHAM','DA_KHAM','DA_HUY','KHONG_DEN')
                NOT NULL DEFAULT 'DA_DAT',
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  -- Mỗi khung giờ của 1 bác sĩ nhận TỐI ĐA 3 bệnh nhân (đếm lịch khác DA_HUY và KHONG_DEN). Giới hạn này không đặt được bằng UNIQUE,
  -- nên backend phải đếm trong 1 transaction (khóa dòng bác sĩ) trước khi tạo lịch. Xem idx_lh_khung_gio.
  -- Chống 1 bệnh nhân bị đặt 2 lịch cùng giờ (ở 2 bác sĩ khác nhau).
  khoa_benh_nhan_gio VARCHAR(40) GENERATED ALWAYS AS (
    IF(trang_thai = 'DA_HUY', NULL, CONCAT(benh_nhan_id, '-', ngay_kham, '-', gio_kham))
  ) STORED,

  CONSTRAINT uq_bn_gio        UNIQUE (khoa_benh_nhan_gio),
  CONSTRAINT uq_stt           UNIQUE (ngay_kham, so_thu_tu),     -- số thứ tự không trùng trong cùng ngày (NULL thì được trùng)
  CONSTRAINT fk_lh_bn FOREIGN KEY (benh_nhan_id) REFERENCES benh_nhan(id),
  CONSTRAINT fk_lh_bs FOREIGN KEY (bac_si_id)    REFERENCES bac_si(id),
  INDEX idx_lh_ngay_tt (ngay_kham, trang_thai),
  INDEX idx_lh_khung_gio (bac_si_id, ngay_kham, gio_kham, trang_thai)   -- đếm số người trong 1 khung giờ
);

-- Thứ tự gọi khám của 1 bác sĩ trong ngày (backend dùng câu này; không tạo VIEW để số bảng vẫn là 14):
--   SELECT id, so_thu_tu, gio_kham, gio_den, GREATEST(gio_kham, gio_den) AS gio_uu_tien
--   FROM lich_hen
--   WHERE bac_si_id = ? AND ngay_kham = ? AND trang_thai = 'DA_DEN'
--   ORDER BY gio_uu_tien, gio_den, so_thu_tu;
-- Đến sớm thì chờ đúng lượt hẹn, đến trễ thì bị xếp lùi. Bác sĩ vẫn là người bấm gọi; hệ thống chỉ gợi ý thứ tự.

-- ---------------------------------------------------------------------
-- 4. KHÁM BỆNH, ĐƠN THUỐC, HÓA ĐƠN
-- ---------------------------------------------------------------------
CREATE TABLE phieu_kham (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  lich_hen_id    INT NOT NULL UNIQUE,
  trieu_chung    TEXT NULL,
  chan_doan      TEXT NULL,
  ket_qua_kham   TEXT NULL,
  ngay_tai_kham  DATE NULL,                          -- NULL = không tái khám
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pk_lh FOREIGN KEY (lich_hen_id) REFERENCES lich_hen(id)
);

CREATE TABLE don_thuoc (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  phieu_kham_id    INT NOT NULL UNIQUE,
  tong_tien_thuoc  DECIMAL(12,0) NOT NULL DEFAULT 0,
  trang_thai       ENUM('CHO_XU_LY','DA_TINH_TIEN','DA_GIAO') NOT NULL DEFAULT 'CHO_XU_LY',
  duoc_si_id       INT NULL,                         -- dược sĩ tính tiền / giao thuốc
  ngay_tinh_tien   DATETIME NULL,
  ngay_giao        DATETIME NULL,                    -- phục vụ báo cáo "thuốc đã giao"
  CONSTRAINT fk_dt_pk FOREIGN KEY (phieu_kham_id) REFERENCES phieu_kham(id),
  CONSTRAINT fk_dt_ds FOREIGN KEY (duoc_si_id)    REFERENCES tai_khoan(id)
);

CREATE TABLE chi_tiet_don_thuoc (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  don_thuoc_id INT NOT NULL,
  thuoc_id     INT NOT NULL,
  so_luong     INT NOT NULL CHECK (so_luong > 0),
  cach_dung    VARCHAR(255) NULL,
  don_gia      DECIMAL(12,0) NOT NULL,               -- chụp giá thuốc lúc kê đơn
  CONSTRAINT uq_ctdt UNIQUE (don_thuoc_id, thuoc_id),
  CONSTRAINT fk_ct_dt FOREIGN KEY (don_thuoc_id) REFERENCES don_thuoc(id),
  CONSTRAINT fk_ct_t  FOREIGN KEY (thuoc_id)     REFERENCES thuoc(id)
);

CREATE TABLE hoa_don (
  id                    INT AUTO_INCREMENT PRIMARY KEY,
  phieu_kham_id         INT NOT NULL UNIQUE,
  tien_kham             DECIMAL(12,0) NOT NULL DEFAULT 0,   -- chụp gia_kham của bác sĩ lúc khám (đổi giá sau này không ảnh hưởng hóa đơn cũ)
  tien_thuoc            DECIMAL(12,0) NOT NULL DEFAULT 0,   -- = 0 khi chưa tính; thu ngân chỉ được thu khi đơn thuốc đã DA_TINH_TIEN (hoặc không có đơn thuốc)
  tong_tien             DECIMAL(12,0) NOT NULL DEFAULT 0,
  hinh_thuc_thanh_toan  ENUM('TIEN_MAT') NOT NULL DEFAULT 'TIEN_MAT',
  trang_thai            ENUM('CHO_THANH_TOAN','DA_THANH_TOAN') NOT NULL DEFAULT 'CHO_THANH_TOAN',
  ngay_thanh_toan       DATETIME NULL,
  thu_ngan_id           INT NULL,
  created_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_hd_tong CHECK (tong_tien = tien_kham + tien_thuoc),
  CONSTRAINT fk_hd_pk FOREIGN KEY (phieu_kham_id) REFERENCES phieu_kham(id),
  CONSTRAINT fk_hd_tn FOREIGN KEY (thu_ngan_id)   REFERENCES tai_khoan(id)
);

CREATE TABLE thong_bao (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  tai_khoan_id  INT NOT NULL,
  loai          VARCHAR(30) NOT NULL,               -- DAT_LICH, HUY_LICH, NHAC_TAI_KHAM...
  noi_dung      VARCHAR(500) NOT NULL,
  da_doc        BOOLEAN NOT NULL DEFAULT FALSE,
  ngay_tao      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tb_tk FOREIGN KEY (tai_khoan_id) REFERENCES tai_khoan(id),
  INDEX idx_tb_tk_doc (tai_khoan_id, da_doc)
);

-- ---------------------------------------------------------------------
-- 5. DỮ LIỆU KHỞI TẠO (tài khoản có mật khẩu băm sẽ do backend seed)
-- ---------------------------------------------------------------------
INSERT INTO vai_tro (ma_vai_tro, ten_vai_tro) VALUES
  ('BENH_NHAN','Bệnh nhân'), ('LE_TAN','Lễ tân'), ('BAC_SI','Bác sĩ'),
  ('DUOC_SI','Dược sĩ'), ('THU_NGAN','Thu ngân'), ('ADMIN','Quản trị viên');

INSERT INTO chuyen_khoa (ten_chuyen_khoa) VALUES
  ('Nội tổng quát'), ('Nhi'), ('Tai mũi họng'), ('Da liễu'), ('Ngoại');

INSERT INTO thuoc (ten_thuoc, don_vi, gia) VALUES
  ('Paracetamol 500mg','viên',1000), ('Amoxicillin 500mg','viên',3000),
  ('Vitamin C 500mg','viên',1500),   ('Loratadine 10mg','viên',2500);
