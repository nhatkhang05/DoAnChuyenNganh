import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LichHen } from '../lich-hen/lich-hen.entity.js';
import { BacSi } from '../bac-si/bac-si.entity.js';
import { LichLamViec } from '../lich-lam-viec/lich-lam-viec.entity.js';
import { BenhNhan } from '../benh-nhan/benh-nhan.entity.js';
import { TaiKhoan } from '../tai-khoan/tai-khoan.entity.js';
import { LeTanService } from './le-tan.service.js';
import { LeTanController } from './le-tan.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([LichHen, BacSi, LichLamViec, BenhNhan, TaiKhoan])],
  controllers: [LeTanController],
  providers: [LeTanService],
  exports: [LeTanService],
})
export class LeTanModule {}
