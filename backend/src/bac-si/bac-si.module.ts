import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BacSi } from './bac-si.entity.js';
import { LichLamViec } from '../lich-lam-viec/lich-lam-viec.entity.js';
import { LichHen } from '../lich-hen/lich-hen.entity.js';
import { BacSiService } from './bac-si.service.js';
import { BacSiController } from './bac-si.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([BacSi, LichLamViec, LichHen])],
  controllers: [BacSiController],
  providers: [BacSiService],
  exports: [TypeOrmModule, BacSiService],
})
export class BacSiModule {}
