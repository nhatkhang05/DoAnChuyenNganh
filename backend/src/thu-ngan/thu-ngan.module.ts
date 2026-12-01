import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HoaDon } from '../hoa-don/hoa-don.entity.js';
import { DonThuoc } from '../don-thuoc/don-thuoc.entity.js';
import { ThuNganService } from './thu-ngan.service.js';
import { ThuNganController } from './thu-ngan.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([HoaDon, DonThuoc])],
  controllers: [ThuNganController],
  providers: [ThuNganService],
  exports: [ThuNganService],
})
export class ThuNganModule {}
