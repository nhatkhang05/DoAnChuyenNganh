import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TaiKhoan } from '../tai-khoan/tai-khoan.entity.js';
import { VaiTro } from '../vai-tro/vai-tro.entity.js';
import { BacSi } from '../bac-si/bac-si.entity.js';
import { ChuyenKhoa } from '../chuyen-khoa/chuyen-khoa.entity.js';
import { BenhNhan } from '../benh-nhan/benh-nhan.entity.js';
import { LichHen } from '../lich-hen/lich-hen.entity.js';
import { LichLamViec } from '../lich-lam-viec/lich-lam-viec.entity.js';
import { DonThuoc } from '../don-thuoc/don-thuoc.entity.js';
import { HoaDon } from '../hoa-don/hoa-don.entity.js';
import { ThongBao } from '../thong-bao/thong-bao.entity.js';
import { OtpCode } from '../otp-code/otp-code.entity.js';
import { Thuoc } from '../thuoc/thuoc.entity.js';
import { PhieuKham } from '../phieu-kham/phieu-kham.entity.js';
import { QuanTriTaiKhoanService } from './quan-tri-tai-khoan.service.js';
import { QuanTriTaiKhoanController } from './quan-tri-tai-khoan.controller.js';
import { QuanTriThuocService } from './quan-tri-thuoc.service.js';
import { QuanTriThuocController } from './quan-tri-thuoc.controller.js';
import { QuanTriThongKeService } from './quan-tri-thong-ke.service.js';
import { QuanTriThongKeController } from './quan-tri-thong-ke.controller.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      TaiKhoan,
      VaiTro,
      BacSi,
      ChuyenKhoa,
      BenhNhan,
      LichHen,
      LichLamViec,
      DonThuoc,
      HoaDon,
      ThongBao,
      OtpCode,
      Thuoc,
      PhieuKham,
    ]),
  ],
  controllers: [
    QuanTriTaiKhoanController,
    QuanTriThuocController,
    QuanTriThongKeController,
  ],
  providers: [
    QuanTriTaiKhoanService,
    QuanTriThuocService,
    QuanTriThongKeService,
  ],
  exports: [
    QuanTriTaiKhoanService,
    QuanTriThuocService,
    QuanTriThongKeService,
  ],
})
export class QuanTriModule {}
