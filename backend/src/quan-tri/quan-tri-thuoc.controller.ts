import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { Roles } from '../auth/roles.decorator.js';
import { QuanTriThuocService } from './quan-tri-thuoc.service.js';
import { LuuThuocDto } from './quan-tri.dto.js';

@Roles('ADMIN')
@Controller('admin')
export class QuanTriThuocController {
  constructor(private readonly thuocService: QuanTriThuocService) { }

  @Get('medicines')
  layDanhSach() {
    return this.thuocService.layDanhSach();
  }

  @Post('medicines')
  taoThuoc(@Body() dto: LuuThuocDto) {
    return this.thuocService.taoThuoc(dto);
  }

  @Patch('medicines/:id')
  suaThuoc(@Param('id', ParseIntPipe) id: number, @Body() dto: LuuThuocDto) {
    return this.thuocService.suaThuoc(id, dto);
  }

  @Post('medicines/:id/toggle')
  @HttpCode(200)
  batTatThuoc(@Param('id', ParseIntPipe) id: number) {
    return this.thuocService.batTatThuoc(id);
  }
}
