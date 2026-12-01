// DTO cho quản trị viên: tạo tài khoản nhân viên và cập nhật hồ sơ bác sĩ (07a)
import { IsInt, IsNumber, IsOptional, IsString } from 'class-validator';

export class TaoTaiKhoanNhanVienDto {
  @IsString({ message: 'Vui lòng nhập họ và tên nhân viên.' })
  fullName: string;

  @IsString({ message: 'Tên đăng nhập không hợp lệ.' })
  username: string;

  @IsString({ message: 'Địa chỉ Gmail chưa đúng định dạng.' })
  email: string;

  @IsString({ message: 'Vai trò không hợp lệ.' })
  role: string;

  @IsOptional()
  @IsString({ message: 'Vui lòng chọn chuyên khoa của bác sĩ.' })
  specialty?: string;

  @IsOptional()
  @IsNumber({}, { message: 'Tiền khám phải là số nguyên từ 0 đến 100.000.000.' })
  price?: number;

  @IsOptional()
  @IsString({ message: 'Học vị không hợp lệ.' })
  title?: string | null;

  @IsOptional()
  @IsString({ message: 'Chức vụ không hợp lệ.' })
  position?: string | null;

  @IsOptional()
  @IsString({ message: 'Thế mạnh không hợp lệ.' })
  strengths?: string | null;

  @IsOptional()
  @IsInt({ message: 'Số năm kinh nghiệm phải là số nguyên từ 0 đến 80.' })
  experienceYears?: number | null;

  @IsOptional()
  @IsString({ message: 'Giới thiệu không hợp lệ.' })
  intro?: string | null;
}

export class CapNhatBacSiDto {
  @IsOptional()
  @IsString({ message: 'Vui lòng nhập họ tên bác sĩ.' })
  fullName?: string;

  @IsOptional()
  @IsString({ message: 'Chuyên khoa không hợp lệ.' })
  specialty?: string;

  @IsOptional()
  @IsNumber({}, { message: 'Tiền khám phải là số nguyên từ 0 đến 100.000.000.' })
  price?: number;

  @IsOptional()
  @IsString({ message: 'Học vị không hợp lệ.' })
  title?: string | null;

  @IsOptional()
  @IsString({ message: 'Chức vụ không hợp lệ.' })
  position?: string | null;

  @IsOptional()
  @IsString({ message: 'Thế mạnh không hợp lệ.' })
  strengths?: string | null;

  @IsOptional()
  @IsInt({ message: 'Số năm kinh nghiệm phải là số nguyên từ 0 đến 80.' })
  experienceYears?: number | null;

  @IsOptional()
  @IsString({ message: 'Giới thiệu không hợp lệ.' })
  intro?: string | null;
}

export class LuuThuocDto {
  @IsString({ message: 'Vui lòng nhập tên thuốc.' })
  name: string;

  @IsString({ message: 'Vui lòng nhập đơn vị tính (viên, hộp, chai...).' })
  unit: string;

  @IsNumber({}, { message: 'Giá thuốc phải là số nguyên lớn hơn 0.' })
  price: number;
}
