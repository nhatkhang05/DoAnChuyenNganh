import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Request,
} from '@nestjs/common';
import { Roles } from '../auth/roles.decorator.js';
import { LichHenService } from './lich-hen.service.js';
import { DatLichDto } from './lich-hen.dto.js';

@Controller('appointments')
export class LichHenController {
  constructor(private readonly lichHenService: LichHenService) { }

  // Lấy danh sách lịch của bệnh nhân đang đăng nhập
  @Roles('BENH_NHAN')
  @Get('mine')
  layLichCuaToi(@Request() req: { user: { id: number } }) {
    return this.lichHenService.layLichCuaToi(req.user.id);
  }

  // Đặt lịch mới
  @Roles('BENH_NHAN')
  @Post()
  datLich(
    @Body() dto: DatLichDto,
    @Request() req: { user: { id: number } },
  ) {
    return this.lichHenService.datLich(dto, req.user.id);
  }

  // Đổi lịch (sửa chính lịch cũ)
  @Roles('BENH_NHAN')
  @Patch(':id')
  doiLich(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DatLichDto,
    @Request() req: { user: { id: number } },
  ) {
    return this.lichHenService.doiLich(id, dto, req.user.id);
  }

  // Hủy lịch
  @Roles('BENH_NHAN')
  @Post(':id/cancel')
  @HttpCode(200)
  huyLich(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: { user: { id: number } },
  ) {
    return this.lichHenService.huyLich(id, req.user.id);
  }
}
