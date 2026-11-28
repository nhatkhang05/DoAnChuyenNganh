// DTO cho đặt lịch và đổi lịch – dùng class-validator với ValidationPipe whitelist: true
import { IsInt, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class DatLichDto {
  @IsInt({ message: 'Mã bác sĩ không hợp lệ.' })
  doctorId: number;

  // Ngày theo định dạng YYYY-MM-DD
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Ngày không đúng định dạng YYYY-MM-DD.' })
  date: string;

  // Giờ theo định dạng HH:MM
  @IsString()
  @Matches(/^\d{2}:\d{2}$/, { message: 'Giờ không đúng định dạng HH:MM.' })
  time: string;

  @IsOptional()
  @IsString()
  @MaxLength(255, { message: 'Lý do khám quá dài (tối đa 255 ký tự).' })
  reason?: string;
}
