import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChuyenKhoa } from './chuyen-khoa.entity.js';
import { ChuyenKhoaService } from './chuyen-khoa.service.js';
import { ChuyenKhoaController } from './chuyen-khoa.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([ChuyenKhoa])],
  controllers: [ChuyenKhoaController],
  providers: [ChuyenKhoaService],
  exports: [TypeOrmModule, ChuyenKhoaService],
})
export class ChuyenKhoaModule {}
