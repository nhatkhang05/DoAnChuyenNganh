import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HoaDon } from './hoa-don.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([HoaDon])],
  exports: [TypeOrmModule],
})
export class HoaDonModule {}
