import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChiTietDonThuoc } from './chi-tiet-don-thuoc.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([ChiTietDonThuoc])],
  exports: [TypeOrmModule],
})
export class ChiTietDonThuocModule {}
