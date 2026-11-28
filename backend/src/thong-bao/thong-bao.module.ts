import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThongBao } from './thong-bao.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([ThongBao])],
  exports: [TypeOrmModule],
})
export class ThongBaoModule {}
