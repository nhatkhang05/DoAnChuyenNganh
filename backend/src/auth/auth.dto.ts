import { IsIn, IsString, MaxLength } from 'class-validator';

export class LoginDto {
  @IsString()
  @MaxLength(100)
  identifier: string;

  @IsString()
  @MaxLength(100)
  password: string;
}

export class OtpDto {
  @IsString()
  @MaxLength(100)
  email: string;

  @IsIn(['DANG_KY', 'QUEN_MAT_KHAU'])
  purpose: 'DANG_KY' | 'QUEN_MAT_KHAU';
}

export class VerifyOtpDto {
  @IsString()
  @MaxLength(100)
  email: string;

  @IsString()
  @MaxLength(10)
  code: string;
}

export class RegisterDto {
  @IsString()
  @MaxLength(100)
  hoTen: string;

  @IsString()
  @MaxLength(20)
  soDienThoai: string;

  @IsString()
  @MaxLength(100)
  email: string;

  @IsString()
  @MaxLength(50)
  tenDangNhap: string;

  @IsString()
  @MaxLength(50)
  matKhau: string;

  @IsString()
  @MaxLength(50)
  xacNhanMatKhau: string;

  @IsString()
  @MaxLength(10)
  code: string;
}

export class ResetPasswordDto {
  @IsString()
  @MaxLength(100)
  email: string;

  @IsString()
  @MaxLength(10)
  code: string;

  @IsString()
  @MaxLength(50)
  matKhauMoi: string;

  @IsString()
  @MaxLength(50)
  xacNhan: string;
}
