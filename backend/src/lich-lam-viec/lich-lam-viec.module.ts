import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LichLamViec } from './lich-lam-viec.entity.js';
import { BacSi } from '../bac-si/bac-si.entity.js';
import { LichHen } from '../lich-hen/lich-hen.entity.js';
import { ThongBao } from '../thong-bao/thong-bao.entity.js';
import { LichLamViecService } from './lich-lam-viec.service.js';
import { LichLamViecController } from './lich-lam-viec.controller.js';
import { LichBacSiController } from './lich-bac-si.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([LichLamViec, BacSi, LichHen, ThongBao])],
  controllers: [LichLamViecController, LichBacSiController],
  providers: [LichLamViecService],
  exports: [TypeOrmModule, LichLamViecService],
})
export class LichLamViecModule {}
