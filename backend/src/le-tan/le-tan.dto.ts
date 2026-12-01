// DTO cho module lễ tân (05a & 05b)
import { IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { GioiTinh } from '../benh-nhan/benh-nhan.entity.js';

export class LocLichHomNayDto {
  @IsOptional()
  @IsString()
  doctorId?: string;
}

export class DangKyVangLaiDto {
  @IsString({ message: 'Vui lòng nhập họ và tên bệnh nhân.' })
  fullName: string;

  @IsString({ message: 'Vui lòng nhập số điện thoại.' })
  phone: string;

  @IsOptional()
  @IsInt({ message: 'Năm sinh chưa hợp lệ.' })
  birthYear?: number | null;

  @IsOptional()
  @IsEnum(GioiTinh, { message: 'Giới tính phải là NAM hoặc NU.' })
  gender?: GioiTinh | null;

  @IsInt({ message: 'Mã bác sĩ không hợp lệ.' })
  @Min(1, { message: 'Mã bác sĩ không hợp lệ.' })
  doctorId: number;

  @IsOptional()
  @IsString()
  reason?: string | null;
}

export class SuaBenhNhanDto {
  @IsOptional()
  @IsString({ message: 'Họ và tên không hợp lệ.' })
  fullName?: string;

  @IsOptional()
  @IsString({ message: 'Số điện thoại không hợp lệ.' })
  phone?: string;

  @IsOptional()
  @IsInt({ message: 'Năm sinh chưa hợp lệ.' })
  birthYear?: number | null;

  @IsOptional()
  @IsEnum(GioiTinh, { message: 'Giới tính phải là NAM hoặc NU.' })
  gender?: GioiTinh | null;
}

export class SuaLichKhamLeTanDto {
  @IsOptional()
  @IsInt({ message: 'Mã bác sĩ không hợp lệ.' })
  @Min(1, { message: 'Mã bác sĩ không hợp lệ.' })
  doctorId?: number;

  @IsOptional()
  @IsString()
  reason?: string | null;
}
