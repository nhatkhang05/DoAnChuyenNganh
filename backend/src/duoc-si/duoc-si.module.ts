import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DonThuoc } from '../don-thuoc/don-thuoc.entity.js';
import { ChiTietDonThuoc } from '../chi-tiet-don-thuoc/chi-tiet-don-thuoc.entity.js';
import { HoaDon } from '../hoa-don/hoa-don.entity.js';
import { DuocSiService } from './duoc-si.service.js';
import { DuocSiController } from './duoc-si.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([DonThuoc, ChiTietDonThuoc, HoaDon])],
  controllers: [DuocSiController],
  providers: [DuocSiService],
  exports: [DuocSiService],
})
export class DuocSiModule {}
