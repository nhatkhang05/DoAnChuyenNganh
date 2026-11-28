import { Controller, Get } from '@nestjs/common';
import { ChuyenKhoaService } from './chuyen-khoa.service.js';

@Controller('specialties')
export class ChuyenKhoaController {
  constructor(private readonly chuyenKhoaService: ChuyenKhoaService) { }

  // Mọi người đã đăng nhập đều xem được danh sách chuyên khoa
  @Get()
  layDanhSach() {
    return this.chuyenKhoaService.layDanhSachHoatDong();
  }
}
