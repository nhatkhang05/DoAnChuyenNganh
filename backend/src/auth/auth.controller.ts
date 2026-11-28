import { Body, Controller, Get, HttpCode, Post, Request } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { Public } from './public.decorator.js';
import {
  LoginDto,
  OtpDto,
  RegisterDto,
  ResetPasswordDto,
  VerifyOtpDto,
} from './auth.dto.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) { }

  @Public()
  @Post('login')
  @HttpCode(200)
  dangNhap(@Body() dto: LoginDto) {
    return this.authService.dangNhap(dto.identifier, dto.password);
  }

  @Get('me')
  layThongTin(@Request() req: { user: { id: number } }) {
    return this.authService.layThongTin(req.user.id);
  }

  @Public()
  @Post('otp')
  @HttpCode(200)
  guiOtp(@Body() dto: OtpDto) {
    return this.authService.guiOtp(dto.email, dto.purpose);
  }

  @Public()
  @Post('otp/verify')
  @HttpCode(200)
  xacNhanOtp(@Body() dto: VerifyOtpDto) {
    return this.authService.xacNhanOtp(dto.email, dto.code);
  }

  @Public()
  @Post('register')
  @HttpCode(201)
  dangKy(@Body() dto: RegisterDto) {
    return this.authService.dangKy(dto);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(200)
  datLaiMatKhau(@Body() dto: ResetPasswordDto) {
    return this.authService.datLaiMatKhau(dto.email, dto.code, dto.matKhauMoi, dto.xacNhan);
  }
}
