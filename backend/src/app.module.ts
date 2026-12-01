import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { APP_GUARD } from '@nestjs/core';
import { KiemTraController } from './kiem-tra.controller.js';
import { AuthModule } from './auth/auth.module.js';
import { JwtAuthGuard } from './auth/jwt-auth.guard.js';
import { RolesGuard } from './auth/roles.guard.js';
import { DungChungModule } from './dung-chung/dung-chung.module.js';

import { VaiTroModule } from './vai-tro/vai-tro.module.js';
import { TaiKhoanModule } from './tai-khoan/tai-khoan.module.js';
import { OtpCodeModule } from './otp-code/otp-code.module.js';
import { ChuyenKhoaModule } from './chuyen-khoa/chuyen-khoa.module.js';
import { BenhNhanModule } from './benh-nhan/benh-nhan.module.js';
import { BacSiModule } from './bac-si/bac-si.module.js';
import { ThuocModule } from './thuoc/thuoc.module.js';
import { LichLamViecModule } from './lich-lam-viec/lich-lam-viec.module.js';
import { LichHenModule } from './lich-hen/lich-hen.module.js';
import { PhieuKhamModule } from './phieu-kham/phieu-kham.module.js';
import { DonThuocModule } from './don-thuoc/don-thuoc.module.js';
import { ChiTietDonThuocModule } from './chi-tiet-don-thuoc/chi-tiet-don-thuoc.module.js';
import { HoaDonModule } from './hoa-don/hoa-don.module.js';
import { ThongBaoModule } from './thong-bao/thong-bao.module.js';
import { LeTanModule } from './le-tan/le-tan.module.js';
import { KhamBenhModule } from './kham-benh/kham-benh.module.js';
import { DuocSiModule } from './duoc-si/duoc-si.module.js';
import { ThuNganModule } from './thu-ngan/thu-ngan.module.js';
import { QuanTriModule } from './quan-tri/quan-tri.module.js';

@Module({
  imports: [
    // 1. Đọc file .env
    ConfigModule.forRoot({ isGlobal: true }),

    // 2. Kết nối CSDL MySQL
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'mysql',
        host: config.get<string>('DB_HOST'),
        port: Number(config.get('DB_PORT')),
        username: config.get<string>('DB_USERNAME'),
        password: config.get<string>('DB_PASSWORD'),
        database: config.get<string>('DB_DATABASE'),
        autoLoadEntities: true,
        synchronize: false,
      }),
    }),

    VaiTroModule,
    TaiKhoanModule,
    OtpCodeModule,
    ChuyenKhoaModule,
    BenhNhanModule,
    BacSiModule,
    ThuocModule,
    LichLamViecModule,
    LichHenModule,
    PhieuKhamModule,
    DonThuocModule,
    ChiTietDonThuocModule,
    HoaDonModule,
    ThongBaoModule,
    DungChungModule,
    AuthModule,
    LeTanModule,
    KhamBenhModule,
    DuocSiModule,
    ThuNganModule,
    QuanTriModule,
  ],
  controllers: [KiemTraController],
  providers: [
    // Guard toàn cục: JWT trước, Roles sau
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule { }
