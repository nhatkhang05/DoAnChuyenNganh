/**
 * Test Vitest cho AuthService.
 * Không cần MySQL – dùng mock repository.
 * Chạy: cd backend && npx vitest run test/auth.service.spec.ts
 */
import { describe, it, expect, vi } from 'vitest';
import * as bcrypt from 'bcryptjs';
import { JwtService } from '@nestjs/jwt';
import { DataSource, Repository } from 'typeorm';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthService } from '../src/auth/auth.service.js';
import { JwtStrategy } from '../src/auth/jwt.strategy.js';
import { TaiKhoan, TrangThaiTaiKhoan } from '../src/tai-khoan/tai-khoan.entity.js';
import { LoaiOtp } from '../src/otp-code/otp-code.entity.js';

function taoRepo(data: object = {}) {
  return {
    findOne: vi.fn().mockResolvedValue(null),
    findOneBy: vi.fn().mockResolvedValue(null),
    existsBy: vi.fn().mockResolvedValue(false),
    findOneByOrFail: vi.fn().mockResolvedValue(null),
    update: vi.fn().mockResolvedValue({}),
    create: vi.fn((_, v) => v),
    save: vi.fn(async (_, v) => ({ ...v, id: 99 })),
    createQueryBuilder: vi.fn(),
    ...data,
  };
}

const matKhauHash = bcrypt.hashSync('123456', 10);
const otpHash = bcrypt.hashSync('123456', 10);

function taoService(override: {
  repoTK?: object;
  repoOtp?: object;
  repoBN?: object;
  repoVT?: object;
  emOverride?: object;
}) {
  const repoTK = taoRepo(override.repoTK ?? {});
  const repoOtp = taoRepo(override.repoOtp ?? {});
  const repoBN = taoRepo(override.repoBN ?? {});
  const repoVT = taoRepo(override.repoVT ?? {});

  const jwtService = { sign: vi.fn().mockReturnValue('token-gia') } as unknown as JwtService;
  const dataSource = {
    transaction: vi.fn(async (cb: (em: unknown) => unknown) => {
      const em = {
        findOne: vi.fn().mockResolvedValue(null),
        create: vi.fn((_: unknown, v: unknown) => v),
        save: vi.fn(async (_: unknown, v: unknown) => ({ ...(v as object), id: 1 })),
        update: vi.fn().mockResolvedValue({}),
        ...override.emOverride,
      };
      return cb(em);
    }),
  } as unknown as DataSource;

  return new AuthService(
    repoTK as any, repoOtp as any, repoBN as any, repoVT as any, jwtService, dataSource,
  );
}

describe('dangNhap', () => {
  it('đăng nhập đúng thì trả token và user', async () => {
    const taiKhoan = {
      id: 1, tenDangNhap: 'admin', email: 'admin@gmail.com', hoTen: 'Admin',
      trangThai: TrangThaiTaiKhoan.ACTIVE, matKhauHash, vaiTro: { maVaiTro: 'ADMIN' },
    };
    const qb = { addSelect: vi.fn().mockReturnThis(), leftJoinAndSelect: vi.fn().mockReturnThis(), where: vi.fn().mockReturnThis(), getOne: vi.fn().mockResolvedValue(taiKhoan) };
    const update = vi.fn().mockResolvedValue({});
    const svc = taoService({ repoTK: { createQueryBuilder: vi.fn().mockReturnValue(qb), update } });

    const kq = await svc.dangNhap('admin', '123456');
    expect(kq.token).toBe('token-gia');
    expect(kq.user.tenDangNhap).toBe('admin');
    expect(update).toHaveBeenCalledWith(1, { lanDangNhapCuoi: expect.any(Date) });
  });

  it('sai mật khẩu thì ném lỗi chung', async () => {
    const taiKhoan = {
      id: 1, tenDangNhap: 'admin', email: 'admin@gmail.com', hoTen: 'Admin',
      trangThai: TrangThaiTaiKhoan.ACTIVE, matKhauHash, vaiTro: { maVaiTro: 'ADMIN' },
    };
    const qb = { addSelect: vi.fn().mockReturnThis(), leftJoinAndSelect: vi.fn().mockReturnThis(), where: vi.fn().mockReturnThis(), getOne: vi.fn().mockResolvedValue(taiKhoan) };
    const svc = taoService({ repoTK: { createQueryBuilder: vi.fn().mockReturnValue(qb) } });

    await expect(svc.dangNhap('admin', 'saimk')).rejects.toMatchObject({ message: 'Sai tên đăng nhập hoặc mật khẩu.' });
  });

  it('không tìm thấy tài khoản thì ném lỗi chung', async () => {
    const qb = { addSelect: vi.fn().mockReturnThis(), leftJoinAndSelect: vi.fn().mockReturnThis(), where: vi.fn().mockReturnThis(), getOne: vi.fn().mockResolvedValue(null) };
    const svc = taoService({ repoTK: { createQueryBuilder: vi.fn().mockReturnValue(qb) } });
    await expect(svc.dangNhap('khongtontai', '123456')).rejects.toMatchObject({ message: 'Sai tên đăng nhập hoặc mật khẩu.' });
  });

  it('tài khoản bị khóa thì báo bị khóa', async () => {
    const taiKhoan = {
      id: 2, tenDangNhap: 'khoa', email: 'khoa@gmail.com', hoTen: 'Khoa',
      trangThai: TrangThaiTaiKhoan.LOCKED, matKhauHash, vaiTro: { maVaiTro: 'BENH_NHAN' },
    };
    const qb = { addSelect: vi.fn().mockReturnThis(), leftJoinAndSelect: vi.fn().mockReturnThis(), where: vi.fn().mockReturnThis(), getOne: vi.fn().mockResolvedValue(taiKhoan) };
    const svc = taoService({ repoTK: { createQueryBuilder: vi.fn().mockReturnValue(qb) } });
    await expect(svc.dangNhap('khoa', '123456')).rejects.toMatchObject({ message: 'Tài khoản này đã bị khóa. Liên hệ quản trị viên.' });
  });
});

describe('guiOtp', () => {
  it('gửi OTP đăng ký thành công', async () => {
    const svc = taoService({
      repoTK: { existsBy: vi.fn().mockResolvedValue(false) },
      repoOtp: { findOne: vi.fn().mockResolvedValue(null), update: vi.fn(), create: vi.fn((v) => v), save: vi.fn(async (v) => v) },
    });
    const kq = await svc.guiOtp('moi@gmail.com', 'DANG_KY');
    expect(kq.message).toContain('gửi mã OTP');
  });

  it('Gmail đã đăng ký thì báo lỗi', async () => {
    const svc = taoService({ repoTK: { existsBy: vi.fn().mockResolvedValue(true) } });
    await expect(svc.guiOtp('cu@gmail.com', 'DANG_KY')).rejects.toThrow('Gmail này đã được dùng');
  });

  it('gửi lại quá sớm thì báo chờ', async () => {
    const otp = { id: 1, createdAt: new Date(Date.now() - 10_000), daDung: false };
    const svc = taoService({
      repoTK: { existsBy: vi.fn().mockResolvedValue(false) },
      repoOtp: { findOne: vi.fn().mockResolvedValue(otp) },
    });
    await expect(svc.guiOtp('moi@gmail.com', 'DANG_KY')).rejects.toThrow('Vui lòng đợi');
  });

  it('quên mật khẩu với email chưa có tài khoản thì không lưu OTP nhưng vẫn báo thành công', async () => {
    const saveMock = vi.fn();
    const svc = taoService({
      repoTK: { existsBy: vi.fn().mockResolvedValue(false) },
      repoOtp: { save: saveMock },
    });
    const kq = await svc.guiOtp('khongtontai@gmail.com', 'QUEN_MAT_KHAU');
    expect(kq.message).toContain('Đã gửi mã OTP');
    expect(saveMock).not.toHaveBeenCalled();
  });
});

describe('xacNhanOtp', () => {
  it('mã đúng thì trả ok', async () => {
    const otp = { id: 1, email: 'x@gmail.com', loai: LoaiOtp.DANG_KY, maHash: otpHash, hetHan: new Date(Date.now() + 60000), soLanSai: 0, daDung: false };
    const svc = taoService({ repoOtp: { findOne: vi.fn().mockResolvedValue(otp), update: vi.fn() } });
    const kq = await svc.xacNhanOtp('x@gmail.com', '123456');
    expect(kq.ok).toBe(true);
  });

  it('mã sai thì tăng soLanSai và báo lỗi', async () => {
    const updateMock = vi.fn();
    const otp = { id: 1, email: 'x@gmail.com', loai: LoaiOtp.DANG_KY, maHash: otpHash, hetHan: new Date(Date.now() + 60000), soLanSai: 0, daDung: false };
    const svc = taoService({ repoOtp: { findOne: vi.fn().mockResolvedValue(otp), update: updateMock } });
    await expect(svc.xacNhanOtp('x@gmail.com', '999999')).rejects.toThrow('Mã OTP chưa đúng');
    expect(updateMock).toHaveBeenCalledWith(1, { soLanSai: 1 });
  });

  it('sai quá 5 lần thì khóa mã', async () => {
    const otp = { id: 1, email: 'x@gmail.com', loai: LoaiOtp.DANG_KY, maHash: otpHash, hetHan: new Date(Date.now() + 60000), soLanSai: 4, daDung: false };
    const svc = taoService({ repoOtp: { findOne: vi.fn().mockResolvedValue(otp), update: vi.fn() } });
    await expect(svc.xacNhanOtp('x@gmail.com', '999999')).rejects.toThrow('đã nhập sai quá nhiều lần');
  });

  it('OTP hết hạn thì báo lỗi', async () => {
    // findOne trả null vì hetHan: MoreThan(now) không khớp – mô phỏng bằng null
    const svc = taoService({ repoOtp: { findOne: vi.fn().mockResolvedValue(null) } });
    await expect(svc.xacNhanOtp('x@gmail.com', '123456')).rejects.toThrow('chưa yêu cầu gửi mã OTP');
  });
});

describe('datLaiMatKhau', () => {
  it('đặt lại mật khẩu thành công', async () => {
    const otp = { id: 1, email: 'r@gmail.com', loai: LoaiOtp.QUEN_MAT_KHAU, maHash: otpHash, hetHan: new Date(Date.now() + 60000), soLanSai: 0, daDung: false };
    const taiKhoan = { id: 5, email: 'r@gmail.com' };
    const updateMock = vi.fn();
    const svc = taoService({
      repoOtp: { findOne: vi.fn().mockResolvedValue(otp), update: updateMock },
      repoTK: { findOneBy: vi.fn().mockResolvedValue(taiKhoan), update: updateMock },
    });
    const kq = await svc.datLaiMatKhau('r@gmail.com', '123456', 'matkhaumoi', 'matkhaumoi');
    expect(kq.message).toContain('thành công');
    expect(updateMock).toHaveBeenCalledTimes(2); // update mật khẩu + update OTP
  });

  it('mật khẩu không khớp thì báo lỗi', async () => {
    const svc = taoService({});
    await expect(svc.datLaiMatKhau('r@gmail.com', '123456', 'matkhau1', 'matkhau2')).rejects.toThrow('chưa khớp');
  });

  it('mật khẩu mới quá ngắn thì báo lỗi', async () => {
    const svc = taoService({});
    await expect(svc.datLaiMatKhau('r@gmail.com', '123456', '12', '12')).rejects.toThrow('ít nhất 6 ký tự');
  });
});

describe('dangKy', () => {
  const inputHopLe = {
    hoTen: '  Nguyễn   Văn A ',
    soDienThoai: '0901 234 567',
    email: 'a@gmail.com',
    tenDangNhap: 'nguyenvana',
    matKhau: '123456',
    xacNhanMatKhau: '123456',
    code: '123456',
  };

  it('đăng ký thành công với SĐT 10 số không dấu cách', async () => {
    const otp = { id: 1, email: 'a@gmail.com', loai: LoaiOtp.DANG_KY, maHash: otpHash, hetHan: new Date(Date.now() + 60000), soLanSai: 0, daDung: false };
    const saveEm = vi.fn(async (_: unknown, v: unknown) => ({ ...(v as object), id: 10 }));
    const svc = taoService({
      repoTK: { existsBy: vi.fn().mockResolvedValue(false) },
      repoOtp: { findOne: vi.fn().mockResolvedValue(otp), update: vi.fn() },
      repoVT: { findOneByOrFail: vi.fn().mockResolvedValue({ id: 1, maVaiTro: 'BENH_NHAN' }) },
      emOverride: { save: saveEm },
    });

    const kq = await svc.dangKy(inputHopLe);
    expect(kq.token).toBe('token-gia');
    expect(kq.user.vaiTro).toBe('BENH_NHAN');
    // Lần save thứ 2 là BenhNhan – SĐT phải là 10 số liền
    expect(saveEm.mock.calls[1][1]).toMatchObject({ hoTen: 'Nguyễn Văn A', soDienThoai: '0901234567' });
  });

  it('sai mã OTP khi đăng ký thì báo lỗi và tăng soLanSai', async () => {
    const otp = { id: 1, email: 'a@gmail.com', loai: LoaiOtp.DANG_KY, maHash: otpHash, hetHan: new Date(Date.now() + 60000), soLanSai: 0, daDung: false };
    const updateOtp = vi.fn();
    const svc = taoService({
      repoTK: { existsBy: vi.fn().mockResolvedValue(false) },
      repoOtp: { findOne: vi.fn().mockResolvedValue(otp), update: updateOtp },
    });

    await expect(svc.dangKy({ ...inputHopLe, code: '999999' })).rejects.toThrow('Mã OTP chưa đúng');
    expect(updateOtp).toHaveBeenCalledWith(1, { soLanSai: 1 });
  });

  it('gắn hồ sơ vãng lai (taiKhoanId NULL) vào tài khoản mới', async () => {
    const otp = { id: 1, email: 'a@gmail.com', loai: LoaiOtp.DANG_KY, maHash: otpHash, hetHan: new Date(Date.now() + 60000), soLanSai: 0, daDung: false };
    const saveEm = vi.fn(async (_: unknown, v: unknown) => ({ ...(v as object), id: 10 }));
    const updateEm = vi.fn();
    const svc = taoService({
      repoTK: { existsBy: vi.fn().mockResolvedValue(false) },
      repoOtp: { findOne: vi.fn().mockResolvedValue(otp), update: vi.fn() },
      repoVT: { findOneByOrFail: vi.fn().mockResolvedValue({ id: 1, maVaiTro: 'BENH_NHAN' }) },
      emOverride: {
        findOne: vi.fn().mockResolvedValue({ id: 77, taiKhoanId: null }),
        save: saveEm,
        update: updateEm,
      },
    });

    await svc.dangKy(inputHopLe);
    expect(saveEm).toHaveBeenCalledTimes(1); // chỉ save TaiKhoan, không tạo mới BenhNhan
    expect(updateEm).toHaveBeenCalledWith(expect.anything(), 77, { taiKhoanId: 10 });
  });

  it('hồ sơ đã thuộc tài khoản khác thì ném ConflictException', async () => {
    const otp = { id: 1, email: 'a@gmail.com', loai: LoaiOtp.DANG_KY, maHash: otpHash, hetHan: new Date(Date.now() + 60000), soLanSai: 0, daDung: false };
    const svc = taoService({
      repoTK: { existsBy: vi.fn().mockResolvedValue(false) },
      repoOtp: { findOne: vi.fn().mockResolvedValue(otp), update: vi.fn() },
      repoVT: { findOneByOrFail: vi.fn().mockResolvedValue({ id: 1, maVaiTro: 'BENH_NHAN' }) },
      emOverride: { findOne: vi.fn().mockResolvedValue({ id: 77, taiKhoanId: 5 }) },
    });

    await expect(svc.dangKy(inputHopLe)).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('JwtStrategy', () => {
  it('từ chối 401 ngay ở request kế tiếp nếu tài khoản bị LOCKED trong DB dù token chưa hết hạn', async () => {
    const config = { get: vi.fn().mockReturnValue('bi-mat-test') } as unknown as ConfigService;
    const taiKhoan = {
      id: 7,
      trangThai: TrangThaiTaiKhoan.ACTIVE,
      vaiTro: { maVaiTro: 'BAC_SI' },
    };
    const repoTK = {
      findOne: vi.fn().mockImplementation(async () => ({ ...taiKhoan })),
    };
    const strategy = new JwtStrategy(config, repoTK as unknown as Repository<TaiKhoan>);

    // Lúc còn ACTIVE thì token hợp lệ
    await expect(strategy.validate({ sub: 7, role: 'BAC_SI' })).resolves.toEqual({
      id: 7,
      role: 'BAC_SI',
    });

    // Vừa bị quản trị khóa -> request kế tiếp dùng cùng token phải bị 401 ngay
    taiKhoan.trangThai = TrangThaiTaiKhoan.LOCKED;
    await expect(strategy.validate({ sub: 7, role: 'BAC_SI' })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
