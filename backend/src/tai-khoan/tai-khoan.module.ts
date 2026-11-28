import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TaiKhoan } from './tai-khoan.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([TaiKhoan])],
  exports: [TypeOrmModule],
})
export class TaiKhoanModule {}
