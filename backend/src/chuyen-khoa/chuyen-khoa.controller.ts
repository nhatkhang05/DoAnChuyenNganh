import { Controller, Get } from '@nestjs/common';
import { ChuyenKhoaService } from './chuyen-khoa.service.js';

@Controller('specialties')
export class ChuyenKhoaController {
  constructor(private readonly chuyenKhoaService: ChuyenKhoaService) { }

  @Get()
  layDanhSach() {
    return this.chuyenKhoaService.layDanhSachHoatDong();
  }
}
