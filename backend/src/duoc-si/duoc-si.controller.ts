import {
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Request,
} from '@nestjs/common';
import { Roles } from '../auth/roles.decorator.js';
import { DuocSiService } from './duoc-si.service.js';

@Roles('DUOC_SI')
@Controller('pharmacy')
export class DuocSiController {
  constructor(private readonly duocSiService: DuocSiService) { }

  @Get('prescriptions')
  layDanhSach(@Query('status') status?: string) {
    return this.duocSiService.layDanhSach(status?.trim() || 'pending');
  }

  @Post('prescriptions/:id/compute')
  @HttpCode(200)
  tinhTienThuoc(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: { user: { id: number } },
  ) {
    return this.duocSiService.tinhTienThuoc(id, req.user.id);
  }

  @Post('prescriptions/:id/deliver')
  @HttpCode(200)
  giaoThuoc(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: { user: { id: number } },
  ) {
    return this.duocSiService.giaoThuoc(id, req.user.id);
  }
}
