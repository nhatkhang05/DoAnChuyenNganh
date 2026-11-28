import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VaiTro } from './vai-tro.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([VaiTro])],
  exports: [TypeOrmModule],
})
export class VaiTroModule {}
