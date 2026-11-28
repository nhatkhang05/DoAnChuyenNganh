import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LichHen } from './lich-hen.entity.js';
import { BenhNhan } from '../benh-nhan/benh-nhan.entity.js';
import { BacSi } from '../bac-si/bac-si.entity.js';
import { LichLamViec } from '../lich-lam-viec/lich-lam-viec.entity.js';
import { LichHenService } from './lich-hen.service.js';
import { LichHenController } from './lich-hen.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([LichHen, BenhNhan, BacSi, LichLamViec])],
  controllers: [LichHenController],
  providers: [LichHenService],
  exports: [TypeOrmModule, LichHenService],
})
export class LichHenModule {}
