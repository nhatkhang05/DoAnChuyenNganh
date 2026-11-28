import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DonThuoc } from './don-thuoc.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([DonThuoc])],
  exports: [TypeOrmModule],
})
export class DonThuocModule {}
