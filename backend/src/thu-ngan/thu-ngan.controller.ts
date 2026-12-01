import {
  Body,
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
import { ThuNganService } from './thu-ngan.service.js';
import { ThanhToanDto } from './thu-ngan.dto.js';

@Roles('THU_NGAN')
@Controller('cashier')
export class ThuNganController {
  constructor(private readonly thuNganService: ThuNganService) { }

  @Get('invoices')
  layDanhSach(@Query('status') status?: string) {
    return this.thuNganService.layDanhSach(status?.trim() || 'pending');
  }

  @Post('invoices/:id/pay')
  @HttpCode(200)
  thuTien(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ThanhToanDto,
    @Request() req: { user: { id: number } },
  ) {
    return this.thuNganService.thuTien(id, req.user.id, dto?.method);
  }
}
