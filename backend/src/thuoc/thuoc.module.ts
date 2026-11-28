import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Thuoc } from './thuoc.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([Thuoc])],
  exports: [TypeOrmModule],
})
export class ThuocModule {}
