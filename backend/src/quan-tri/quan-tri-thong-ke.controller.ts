import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../auth/roles.decorator.js';
import { QuanTriThongKeService } from './quan-tri-thong-ke.service.js';

@Roles('ADMIN')
@Controller('admin')
export class QuanTriThongKeController {
  constructor(private readonly thongKeService: QuanTriThongKeService) { }

  @Get('stats')
  layThongKe(@Query('range') range?: string) {
    return this.thongKeService.layThongKe(range);
  }
}
