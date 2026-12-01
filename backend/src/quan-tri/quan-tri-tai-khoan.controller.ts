import {
  Body,
  Controller,
  Delete,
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
import { QuanTriTaiKhoanService } from './quan-tri-tai-khoan.service.js';
import { CapNhatBacSiDto, TaoTaiKhoanNhanVienDto } from './quan-tri.dto.js';

@Roles('ADMIN')
@Controller('admin')
export class QuanTriTaiKhoanController {
  constructor(private readonly quanTriService: QuanTriTaiKhoanService) { }

  @Get('accounts')
  layDanhSach(@Query('role') role?: string, @Query('q') q?: string) {
    return this.quanTriService.layDanhSach(
      role?.trim() || undefined,
      q?.trim() || undefined,
    );
  }

  @Get('accounts/suggest-username')
  goiYTenDangNhap(@Query('name') name?: string) {
    return this.quanTriService.goiYTenDangNhap(name);
  }

  @Post('accounts')
  taoTaiKhoan(@Body() dto: TaoTaiKhoanNhanVienDto) {
    return this.quanTriService.taoTaiKhoan(dto);
  }

  @Post('accounts/:id/lock')
  @HttpCode(200)
  khoaMoKhoa(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: { user: { id: number } },
  ) {
    return this.quanTriService.khoaMoKhoa(id, req.user.id);
  }

  @Delete('accounts/:id')
  xoaTaiKhoan(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: { user: { id: number } },
  ) {
    return this.quanTriService.xoaTaiKhoan(id, req.user.id);
  }

  @Patch('doctors/:id')
  suaBacSi(@Param('id', ParseIntPipe) id: number, @Body() dto: CapNhatBacSiDto) {
    return this.quanTriService.suaBacSi(id, dto);
  }
}
