import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PhieuKham } from './phieu-kham.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([PhieuKham])],
  exports: [TypeOrmModule],
})
export class PhieuKhamModule {}
