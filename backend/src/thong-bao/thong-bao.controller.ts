import { Controller, Get, HttpCode, Param, ParseIntPipe, Post, Request } from '@nestjs/common';
import { ThongBaoService } from './thong-bao.service.js';

@Controller('notifications')
export class ThongBaoController {
  constructor(private readonly thongBaoService: ThongBaoService) { }

  @Get()
  layDanhSach(@Request() req: { user: { id: number } }) {
    return this.thongBaoService.layDanhSachCuaToi(req.user.id);
  }

  @Post(':id/read')
  @HttpCode(200)
  danhDauDaDoc(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: { user: { id: number } },
  ) {
    return this.thongBaoService.danhDauDaDoc(id, req.user.id);
  }
}
