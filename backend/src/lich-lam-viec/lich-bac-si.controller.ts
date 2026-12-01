import { Controller, Get, Query, Request } from '@nestjs/common';
import { Roles } from '../auth/roles.decorator.js';
import { LichLamViecService } from './lich-lam-viec.service.js';

@Roles('BAC_SI')
@Controller('doctor/schedule')
export class LichBacSiController {
  constructor(private readonly lichLamViecService: LichLamViecService) { }

  @Get()
  layLichCuaToi(
    @Request() req: { user: { id: number } },
    @Query('date') date?: string,
  ) {
    return this.lichLamViecService.layLichBacSi(req.user.id, date?.trim() || undefined);
  }
}
