import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LichLamViec } from './lich-lam-viec.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([LichLamViec])],
  exports: [TypeOrmModule],
})
export class LichLamViecModule {}
