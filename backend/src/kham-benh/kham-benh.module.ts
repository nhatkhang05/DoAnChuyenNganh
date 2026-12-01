import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LichHen } from '../lich-hen/lich-hen.entity.js';
import { BacSi } from '../bac-si/bac-si.entity.js';
import { Thuoc } from '../thuoc/thuoc.entity.js';
import { PhieuKham } from '../phieu-kham/phieu-kham.entity.js';
import { DonThuoc } from '../don-thuoc/don-thuoc.entity.js';
import { ChiTietDonThuoc } from '../chi-tiet-don-thuoc/chi-tiet-don-thuoc.entity.js';
import { HoaDon } from '../hoa-don/hoa-don.entity.js';
import { KhamBenhService } from './kham-benh.service.js';
import { KhamBenhController } from './kham-benh.controller.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      LichHen,
      BacSi,
      Thuoc,
      PhieuKham,
      DonThuoc,
      ChiTietDonThuoc,
      HoaDon,
    ]),
  ],
  controllers: [KhamBenhController],
  providers: [KhamBenhService],
  exports: [KhamBenhService],
})
export class KhamBenhModule {}
