import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThongBao } from './thong-bao.entity.js';
import { ThongBaoService } from './thong-bao.service.js';
import { ThongBaoController } from './thong-bao.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([ThongBao])],
  controllers: [ThongBaoController],
  providers: [ThongBaoService],
  exports: [TypeOrmModule, ThongBaoService],
})
export class ThongBaoModule {}
