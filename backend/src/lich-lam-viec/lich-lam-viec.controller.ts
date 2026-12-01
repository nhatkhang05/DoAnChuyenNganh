import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { Roles } from '../auth/roles.decorator.js';
import { LichLamViecService } from './lich-lam-viec.service.js';
import { BaoNghiCaDto, SaoChepTuanDto, TaoCaLamViecDto } from './lich-lam-viec.dto.js';

@Roles('ADMIN')
@Controller('admin/schedules')
export class LichLamViecController {
  constructor(private readonly lichLamViecService: LichLamViecService) { }

  @Get()
  layDanhSach(
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('doctorId') doctorId?: string,
  ) {
    let maBacSi: number | undefined;
    if (doctorId !== undefined && doctorId.trim() !== '') {
      const parsed = Number(doctorId);
      if (!Number.isInteger(parsed) || parsed <= 0) {
        throw new BadRequestException('Mã bác sĩ không hợp lệ.');
      }
      maBacSi = parsed;
    }

    return this.lichLamViecService.layDanhSach(
      from?.trim() || undefined,
      to?.trim() || undefined,
      maBacSi,
    );
  }

  @Post()
  taoCa(@Body() dto: TaoCaLamViecDto) {
    return this.lichLamViecService.taoCa(dto);
  }

  @Post('copy-week')
  @HttpCode(200)
  saoChepTuan(@Body() dto: SaoChepTuanDto) {
    return this.lichLamViecService.saoChepTuan(dto);
  }

  @Post(':id/off')
  @HttpCode(200)
  baoNghiCa(@Param('id', ParseIntPipe) id: number, @Body() dto: BaoNghiCaDto) {
    return this.lichLamViecService.baoNghiCa(id, dto);
  }

  @Delete(':id')
  xoaCa(@Param('id', ParseIntPipe) id: number) {
    return this.lichLamViecService.xoaCa(id);
  }
}
