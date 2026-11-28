import { BadRequestException, Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { BacSiService } from './bac-si.service.js';

@Controller('doctors')
export class BacSiController {
  constructor(private readonly bacSiService: BacSiService) { }

  @Get()
  layDanhSach(
    @Query('specialtyId') specialtyId?: string,
    @Query('date') date?: string,
  ) {
    let maChuyenKhoa: number | undefined;
    if (specialtyId !== undefined && specialtyId.trim() !== '') {
      const parsed = Number(specialtyId);
      if (!Number.isInteger(parsed) || parsed <= 0) {
        throw new BadRequestException('Mã chuyên khoa không hợp lệ.');
      }
      maChuyenKhoa = parsed;
    }

    const ngay = date?.trim() ? date.trim() : undefined;
    return this.bacSiService.layDanhSach(maChuyenKhoa, ngay);
  }

  @Get(':id')
  layChiTiet(@Param('id', ParseIntPipe) id: number) {
    return this.bacSiService.layChiTiet(id);
  }

  @Get(':id/slots')
  layKhungGio(
    @Param('id', ParseIntPipe) id: number,
    @Query('date') date?: string,
  ) {
    return this.bacSiService.layKhungGio(id, date?.trim());
  }
}
