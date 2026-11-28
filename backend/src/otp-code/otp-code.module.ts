import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OtpCode } from './otp-code.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([OtpCode])],
  exports: [TypeOrmModule],
})
export class OtpCodeModule {}
