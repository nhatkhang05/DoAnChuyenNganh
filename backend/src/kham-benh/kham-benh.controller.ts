import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Request,
} from '@nestjs/common';
import { Roles } from '../auth/roles.decorator.js';
import { KhamBenhService } from './kham-benh.service.js';
import { KetThucKhamDto, SuaBenhAnDto } from './kham-benh.dto.js';

@Roles('BAC_SI')
@Controller('doctor')
export class KhamBenhController {
  constructor(private readonly khamBenhService: KhamBenhService) { }

  @Get('queue')
  layHangCho(@Request() req: { user: { id: number } }) {
    return this.khamBenhService.layHangCho(req.user.id);
  }

  @Get('medicines')
  layDanhMucThuoc(@Request() req: { user: { id: number } }) {
    return this.khamBenhService.layDanhMucThuoc(req.user.id);
  }

  @Post('appointments/:id/call')
  @HttpCode(200)
  goiVaoKham(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: { user: { id: number } },
  ) {
    return this.khamBenhService.goiVaoKham(id, req.user.id);
  }

  @Post('appointments/:id/skip')
  @HttpCode(200)
  boQuaLuot(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: { user: { id: number } },
  ) {
    return this.khamBenhService.boQuaLuot(id, req.user.id);
  }

  @Post('appointments/:id/finish')
  @HttpCode(200)
  ketThucKham(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: KetThucKhamDto,
    @Request() req: { user: { id: number } },
  ) {
    return this.khamBenhService.ketThucKham(id, dto, req.user.id);
  }

  @Get('done')
  layDanhSachDaKham(
    @Request() req: { user: { id: number } },
    @Query('date') date?: string,
    @Query('q') q?: string,
  ) {
    return this.khamBenhService.layDanhSachDaKham(
      req.user.id,
      date?.trim() || undefined,
      q?.trim() || undefined,
    );
  }

  @Patch('appointments/:id/record')
  suaBenhAn(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SuaBenhAnDto,
    @Request() req: { user: { id: number } },
  ) {
    return this.khamBenhService.suaBenhAn(id, dto, req.user.id);
  }
}
