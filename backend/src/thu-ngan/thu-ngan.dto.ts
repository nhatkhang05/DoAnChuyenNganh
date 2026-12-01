// DTO cho module thu ngân (06b)
import { IsOptional, IsString } from 'class-validator';

export class ThanhToanDto {
  @IsOptional()
  @IsString({ message: 'Hình thức thanh toán không hợp lệ.' })
  method?: string;
}
