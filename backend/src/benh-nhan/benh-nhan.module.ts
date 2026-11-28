import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BenhNhan } from './benh-nhan.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([BenhNhan])],
  exports: [TypeOrmModule],
})
export class BenhNhanModule {}
