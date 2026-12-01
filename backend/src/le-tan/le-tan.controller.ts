import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Roles } from '../auth/roles.decorator.js';
import { LeTanService } from './le-tan.service.js';
import { DangKyVangLaiDto, SuaBenhNhanDto, SuaLichKhamLeTanDto } from './le-tan.dto.js';

@Roles('LE_TAN')
@Controller('reception')
export class LeTanController {
  constructor(private readonly leTanService: LeTanService) { }

  @Get('today')
  layDanhSachHomNay(@Query('doctorId') doctorId?: string) {
    let maBacSi: number | undefined;
    if (doctorId !== undefined && doctorId.trim() !== '') {
      const parsed = Number(doctorId);
      if (!Number.isInteger(parsed) || parsed <= 0) {
        throw new BadRequestException('Mã bác sĩ không hợp lệ.');
      }
      maBacSi = parsed;
    }
    return this.leTanService.layDanhSachHomNay(maBacSi);
  }

  @Post('appointments/:id/arrive')
  @HttpCode(200)
  xacNhanDen(@Param('id', ParseIntPipe) id: number) {
    return this.leTanService.xacNhanDen(id);
  }

  @Post('appointments/:id/move-late')
  @HttpCode(200)
  doiLichTre(@Param('id', ParseIntPipe) id: number) {
    return this.leTanService.doiLichTre(id);
  }

  @Post('appointments/:id/no-show')
  @HttpCode(200)
  baoKhongDen(@Param('id', ParseIntPipe) id: number) {
    return this.leTanService.baoKhongDen(id);
  }

  @Post('appointments/:id/reissue-number')
  @HttpCode(200)
  capSoMoi(@Param('id', ParseIntPipe) id: number) {
    return this.leTanService.capSoMoi(id);
  }

  @Post('appointments/:id/undo-arrival')
  @HttpCode(200)
  hoanTacDen(@Param('id', ParseIntPipe) id: number) {
    return this.leTanService.hoanTacDen(id);
  }

  @Post('appointments/:id/cancel-visit')
  @HttpCode(200)
  huyLuot(@Param('id', ParseIntPipe) id: number) {
    return this.leTanService.huyLuot(id);
  }

  @Post('walk-ins')
  dangKyVangLai(@Body() dto: DangKyVangLaiDto) {
    return this.leTanService.dangKyVangLai(dto);
  }

  @Get('patients')
  timBenhNhan(@Query('q') q?: string) {
    return this.leTanService.timBenhNhan(q);
  }

  @Patch('patients/:id')
  suaBenhNhan(@Param('id', ParseIntPipe) id: number, @Body() dto: SuaBenhNhanDto) {
    return this.leTanService.suaBenhNhan(id, dto);
  }

  @Patch('appointments/:id')
  suaLichKham(@Param('id', ParseIntPipe) id: number, @Body() dto: SuaLichKhamLeTanDto) {
    return this.leTanService.suaLichKham(id, dto);
  }

  @Get('leave-cancellations')
  layDanhSachHuyDoBacSiNghi(@Query('from') from?: string, @Query('to') to?: string) {
    return this.leTanService.layDanhSachHuyDoBacSiNghi(
      from?.trim() || undefined,
      to?.trim() || undefined,
    );
  }
}
