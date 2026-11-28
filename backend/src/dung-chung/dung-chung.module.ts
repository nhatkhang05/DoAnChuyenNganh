import { Global, Module } from '@nestjs/common';
import { ThoiGianService } from './thoi-gian.service.js';

@Global()
@Module({
  providers: [ThoiGianService],
  exports: [ThoiGianService],
})
export class DungChungModule { }
