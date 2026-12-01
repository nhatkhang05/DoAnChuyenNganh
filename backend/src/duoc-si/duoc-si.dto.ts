// DTO cho module dược sĩ (06b)
import { IsIn, IsOptional, IsString } from 'class-validator';

export class LocDonThuocDto {
  @IsOptional()
  @IsString()
  @IsIn(['pending', 'delivered'], { message: 'Trạng thái lọc phải là pending hoặc delivered.' })
  status?: string;
}
