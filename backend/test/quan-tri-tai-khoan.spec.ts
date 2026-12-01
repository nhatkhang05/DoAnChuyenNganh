/**
 * Test Vitest cho quản trị tài khoản & hồ sơ bác sĩ (bước 07a).
 * Không cần MySQL – dùng mock repository và transaction giả lập rollback.
 * Chạy: cd backend && npx vitest run test/quan-tri-tai-khoan.spec.ts
 */
import { describe, it, expect, vi } from 'vitest';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { DataSource, Repository } from 'typeorm';
import { QuanTriTaiKhoanService, tinhQuyenXoa } from '../src/quan-tri/quan-tri-tai-khoan.service.js';
import { QuanTriTaiKhoanController } from '../src/quan-tri/quan-tri-tai-khoan.controller.js';
import { RolesGuard } from '../src/auth/roles.guard.js';
import { JwtStrategy } from '../src/auth/jwt.strategy.js';
import { TaiKhoan, TrangThaiTaiKhoan } from '../src/tai-khoan/tai-khoan.entity.js';
import { BacSi } from '../src/bac-si/bac-si.entity.js';
import { BenhNhan } from '../src/benh-nhan/benh-nhan.entity.js';
import { LichHen, TrangThaiLichHen } from '../src/lich-hen/lich-hen.entity.js';
import { LichLamViec } from '../src/lich-lam-viec/lich-lam-viec.entity.js';
import { DonThuoc } from '../src/don-thuoc/don-thuoc.entity.js';
import { HoaDon } from '../src/hoa-don/hoa-don.entity.js';
import { ThongBao } from '../src/thong-bao/thong-bao.entity.js';
import { OtpCode } from '../src/otp-code/otp-code.entity.js';
import { ThoiGianService } from '../src/dung-chung/thoi-gian.service.js';

interface TaiKhoanGia {
  id: number;
  vaiTroId?: number;
  tenDangNhap: string;
  matKhauHash?: string;
  email: string;
  hoTen: string;
  trangThai: TrangThaiTaiKhoan;
  lanDangNhapCuoi: Date | null;
  vaiTro: { id: number; maVaiTro: string };
  bacSi?: BacSiGia | null;
  benhNhan?: { id: number; taiKhoanId: number } | null;
}

interface BacSiGia {
  id: number;
  taiKhoanId?: number;
  taiKhoan?: TaiKhoanGia;
  chuyenKhoa: { id: number; tenChuyenKhoa: string; hoatDong: boolean };
  giaKham: number;
  hocVi: string | null;
  chucVu: string | null;
  theManh: string | null;
  soNamKinhNghiem: number | null;
  gioiThieu: string | null;
}

function taoMoiTruong(cauHinh: {
  homNay?: string;
  taiKhoans?: TaiKhoanGia[];
  bacSis?: BacSiGia[];
  lichHens?: Array<{
    id: number;
    benhNhanId: number;
    bacSiId: number;
    ngayKham: string;
    trangThai: TrangThaiLichHen;
  }>;
  donThuocs?: Array<{ id: number; duocSiId: number | null }>;
  hoaDons?: Array<{ id: number; thuNganId: number | null; tienKham: number }>;
  loiKhiLuuBacSi?: boolean;
} = {}) {
  let danhSachTk: TaiKhoanGia[] = (cauHinh.taiKhoans ?? []).map((x) => ({ ...x }));
  let danhSachBs: BacSiGia[] = (cauHinh.bacSis ?? []).map((x) => ({
    ...x,
    chuyenKhoa: { ...x.chuyenKhoa },
  }));
  let danhSachBn = danhSachTk
    .filter((t) => t.benhNhan)
    .map((t) => ({ id: t.benhNhan!.id, taiKhoanId: t.id }));
  const danhSachLich = [...(cauHinh.lichHens ?? [])];
  const danhSachDon = [...(cauHinh.donThuocs ?? [])];
  const danhSachHd = [...(cauHinh.hoaDons ?? [])];

  const vaiTroMap: Record<string, { id: number; maVaiTro: string }> = {
    BENH_NHAN: { id: 1, maVaiTro: 'BENH_NHAN' },
    LE_TAN: { id: 2, maVaiTro: 'LE_TAN' },
    BAC_SI: { id: 3, maVaiTro: 'BAC_SI' },
    DUOC_SI: { id: 4, maVaiTro: 'DUOC_SI' },
    THU_NGAN: { id: 5, maVaiTro: 'THU_NGAN' },
    ADMIN: { id: 6, maVaiTro: 'ADMIN' },
  };
  const chuyenKhoas = [
    { id: 1, tenChuyenKhoa: 'Nội tổng quát', hoatDong: true },
    { id: 2, tenChuyenKhoa: 'Nhi khoa', hoatDong: true },
    { id: 3, tenChuyenKhoa: 'Ngừng hoạt động', hoatDong: false },
  ];

  const thuTuKhoaTrongTx: string[] = [];
  const lenhXoa: Array<{ entity: unknown; where: unknown }> = [];
  let tkIdTiep = 100;
  let bsIdTiep = 200;

  function taoMockQb(
    rowsFn: (ids: number[], selectedCol: string) => Array<{ id: number; cnt: number }>,
  ) {
    let idsFilter: number[] = [];
    let selectedCol = '';
    const qb = {
      select: vi.fn((col: string) => {
        selectedCol = col;
        return qb;
      }),
      addSelect: vi.fn().mockReturnThis(),
      where: vi.fn((_sql: string, params: { ids: number[] }) => {
        idsFilter = params.ids ?? [];
        return qb;
      }),
      groupBy: vi.fn().mockReturnThis(),
      getRawMany: vi.fn(async () => rowsFn(idsFilter, selectedCol)),
    };
    return qb;
  }

  const repoTaiKhoan = {
    find: vi.fn(async (opts?: { where?: { tenDangNhap?: { _value?: string } } }) => {
      if (opts?.where?.tenDangNhap) {
        const prefix = String(opts.where.tenDangNhap._value ?? '').replace(/%$/, '').toLowerCase();
        return danhSachTk
          .filter((t) => t.tenDangNhap.toLowerCase().startsWith(prefix))
          .map((t) => ({ id: t.id, tenDangNhap: t.tenDangNhap }));
      }
      return danhSachTk.map((t) => ({ ...t }));
    }),
    existsBy: vi.fn(async (where: { tenDangNhap?: string; email?: string }) =>
      danhSachTk.some(
        (t) =>
          (where.tenDangNhap !== undefined && t.tenDangNhap === where.tenDangNhap) ||
          (where.email !== undefined && t.email === where.email),
      ),
    ),
  };

  const repoVaiTro = {
    findOneByOrFail: vi.fn(async (where: { maVaiTro: string }) => vaiTroMap[where.maVaiTro]),
  };

  const repoChuyenKhoa = {
    findOne: vi.fn(async (opts: { where: { tenChuyenKhoa: string; hoatDong: boolean } }) =>
      chuyenKhoas.find(
        (c) => c.tenChuyenKhoa === opts.where.tenChuyenKhoa && c.hoatDong === opts.where.hoatDong,
      ) ?? null,
    ),
  };

  const repoLichHen = {
    createQueryBuilder: vi.fn(() =>
      taoMockQb((ids, selectedCol) => {
        const dem = new Map<number, number>();
        for (const lh of danhSachLich) {
          const khoaId = selectedCol.includes('benhNhanId') ? lh.benhNhanId : lh.bacSiId;
          if (ids.includes(khoaId)) dem.set(khoaId, (dem.get(khoaId) ?? 0) + 1);
        }
        return [...dem.entries()].map(([id, cnt]) => ({ id, cnt }));
      }),
    ),
  };

  const repoDonThuoc = {
    createQueryBuilder: vi.fn(() =>
      taoMockQb((ids) => {
        const dem = new Map<number, number>();
        for (const d of danhSachDon) {
          if (d.duocSiId !== null && ids.includes(d.duocSiId)) {
            dem.set(d.duocSiId, (dem.get(d.duocSiId) ?? 0) + 1);
          }
        }
        return [...dem.entries()].map(([id, cnt]) => ({ id, cnt }));
      }),
    ),
  };

  const repoHoaDon = {
    createQueryBuilder: vi.fn(() =>
      taoMockQb((ids) => {
        const dem = new Map<number, number>();
        for (const h of danhSachHd) {
          if (h.thuNganId !== null && ids.includes(h.thuNganId)) {
            dem.set(h.thuNganId, (dem.get(h.thuNganId) ?? 0) + 1);
          }
        }
        return [...dem.entries()].map(([id, cnt]) => ({ id, cnt }));
      }),
    ),
  };

  const thoiGian = {
    homNay: vi.fn(() => cauHinh.homNay ?? '2026-11-24'),
  } as unknown as ThoiGianService;

  const dataSource = {
    transaction: vi.fn(async (cb: (em: unknown) => Promise<unknown>) => {
      // Bản nháp trong transaction để rollback nếu có lỗi ném ra
      const nhapTk = danhSachTk.map((x) => ({ ...x }));
      const nhapBs = danhSachBs.map((x) => ({ ...x, chuyenKhoa: { ...x.chuyenKhoa } }));
      const nhapBn = danhSachBn.map((x) => ({ ...x }));

      const em = {
        create: vi.fn((_entity: unknown, val: object) => ({ ...val })),
        save: vi.fn(async (entity: unknown, val: Record<string, any>) => {
          if (entity === TaiKhoan) {
            if (!val.id) {
              const moi = { ...val, id: tkIdTiep++ } as TaiKhoanGia;
              nhapTk.push(moi);
              return moi;
            }
            const idx = nhapTk.findIndex((x) => x.id === val.id);
            if (idx >= 0) nhapTk[idx] = { ...nhapTk[idx], ...val };
            return nhapTk[idx];
          }
          if (entity === BacSi) {
            if (cauHinh.loiKhiLuuBacSi) {
              throw new Error('Lỗi DB giả lập khi lưu bác sĩ');
            }
            if (!val.id) {
              const moi = { ...val, id: bsIdTiep++ } as BacSiGia;
              nhapBs.push(moi);
              return moi;
            }
            const idx = nhapBs.findIndex((x) => x.id === val.id);
            if (idx >= 0) nhapBs[idx] = { ...nhapBs[idx], ...val };
            return nhapBs[idx];
          }
          return val;
        }),
        update: vi.fn(async (entity: unknown, where: { id: number }, patch: { hoTen: string }) => {
          if (entity === TaiKhoan) {
            const idx = nhapTk.findIndex((x) => x.id === where.id);
            if (idx >= 0) nhapTk[idx].hoTen = patch.hoTen;
          }
          return { affected: 1 };
        }),
        findOne: vi.fn(
          async (entity: unknown, opts: { where: { id: number }; lock?: { mode: string } }) => {
            if (entity === BacSi) {
              if (opts.lock) thuTuKhoaTrongTx.push(`BacSi:${opts.where.id}`);
              const bs = nhapBs.find((x) => x.id === opts.where.id);
              if (!bs) return null;
              const tk = bs.taiKhoan ?? nhapTk.find((t) => t.bacSi?.id === bs.id);
              return { ...bs, taiKhoan: tk ? { ...tk } : undefined };
            }
            if (entity === TaiKhoan) {
              if (opts.lock) thuTuKhoaTrongTx.push(`TaiKhoan:${opts.where.id}`);
              const tk = nhapTk.find((x) => x.id === opts.where.id);
              return tk ? { ...tk } : null;
            }
            return null;
          },
        ),
        count: vi.fn(async (entity: unknown, opts: { where: Record<string, any> }) => {
          const w = opts.where;
          if (entity === LichHen) {
            return danhSachLich.filter((lh) => {
              if (w.benhNhanId !== undefined && lh.benhNhanId !== w.benhNhanId) return false;
              if (w.bacSiId !== undefined && lh.bacSiId !== w.bacSiId) return false;
              if (w.trangThai?._value && !w.trangThai._value.includes(lh.trangThai)) return false;
              if (w.ngayKham?._value && lh.ngayKham < w.ngayKham._value) return false;
              return true;
            }).length;
          }
          if (entity === DonThuoc) {
            return danhSachDon.filter((d) => d.duocSiId === w.duocSiId).length;
          }
          if (entity === HoaDon) {
            return danhSachHd.filter((h) => h.thuNganId === w.thuNganId).length;
          }
          return 0;
        }),
        delete: vi.fn(async (entity: unknown, where: Record<string, any>) => {
          lenhXoa.push({ entity, where });
          if (entity === BacSi) {
            const idx = nhapBs.findIndex((x) => x.id === where.id);
            if (idx >= 0) nhapBs.splice(idx, 1);
          } else if (entity === BenhNhan) {
            const idx = nhapBn.findIndex((x) => x.id === where.id);
            if (idx >= 0) nhapBn.splice(idx, 1);
          } else if (entity === TaiKhoan) {
            const idx = nhapTk.findIndex((x) => x.id === where.id);
            if (idx >= 0) nhapTk.splice(idx, 1);
          }
          return { affected: 1 };
        }),
      };

      const res = await cb(em);
      // Chỉ commit khi callback hoàn tất không lỗi
      danhSachTk = nhapTk;
      danhSachBs = nhapBs;
      danhSachBn = nhapBn;
      return res;
    }),
  } as unknown as DataSource;

  const svc = new QuanTriTaiKhoanService(
    repoTaiKhoan as never,
    repoVaiTro as never,
    repoChuyenKhoa as never,
    repoLichHen as never,
    repoDonThuoc as never,
    repoHoaDon as never,
    thoiGian,
    dataSource,
  );

  return {
    svc,
    getDanhSachTk: () => danhSachTk,
    getDanhSachBs: () => danhSachBs,
    danhSachHd,
    thuTuKhoaTrongTx,
    lenhXoa,
    repoLichHen,
    repoDonThuoc,
    repoHoaDon,
  };
}

describe('QuanTriTaiKhoanService (07a)', () => {
  describe('GET /admin/accounts — danh sách, quyền xóa, lọc và đếm gộp', () => {
    it('tính đúng canDelete và deleteReason cho cả 6 vai trò (có và chưa có dữ liệu)', () => {
      expect(tinhQuyenXoa('ADMIN', {})).toEqual({
        canDelete: false,
        deleteReason: 'Không xóa tài khoản quản trị viên.',
      });
      expect(tinhQuyenXoa('BENH_NHAN', { soLichBenhNhan: 3 })).toEqual({
        canDelete: false,
        deleteReason: 'Đã có 3 lượt đặt lịch/khám, chỉ có thể khóa.',
      });
      expect(tinhQuyenXoa('BENH_NHAN', { soLichBenhNhan: 0 })).toEqual({
        canDelete: true,
        deleteReason: 'Chưa có dữ liệu nào, có thể xóa.',
      });
      expect(tinhQuyenXoa('BAC_SI', { soLichBacSi: 2 })).toEqual({
        canDelete: false,
        deleteReason: 'Đã có 2 lịch hẹn, chỉ có thể khóa.',
      });
      expect(tinhQuyenXoa('BAC_SI', { soLichBacSi: 0 })).toEqual({
        canDelete: true,
        deleteReason: 'Chưa có dữ liệu nào, có thể xóa.',
      });
      expect(tinhQuyenXoa('DUOC_SI', { soDonDuocSi: 5 })).toEqual({
        canDelete: false,
        deleteReason: 'Đã xử lý 5 đơn thuốc, chỉ có thể khóa.',
      });
      expect(tinhQuyenXoa('DUOC_SI', { soDonDuocSi: 0 })).toEqual({
        canDelete: true,
        deleteReason: 'Chưa có dữ liệu nào, có thể xóa.',
      });
      expect(tinhQuyenXoa('THU_NGAN', { soHoaDonThuNgan: 4 })).toEqual({
        canDelete: false,
        deleteReason: 'Đã thu 4 hóa đơn, chỉ có thể khóa.',
      });
      expect(tinhQuyenXoa('THU_NGAN', { soHoaDonThuNgan: 0 })).toEqual({
        canDelete: true,
        deleteReason: 'Chưa có dữ liệu nào, có thể xóa.',
      });
      expect(tinhQuyenXoa('LE_TAN', { lanDangNhapCuoi: new Date() })).toEqual({
        canDelete: false,
        deleteReason: 'Đã từng đăng nhập làm việc, chỉ có thể khóa.',
      });
      expect(tinhQuyenXoa('LE_TAN', { lanDangNhapCuoi: null })).toEqual({
        canDelete: true,
        deleteReason: 'Chưa có dữ liệu nào, có thể xóa.',
      });
    });

    it('đếm dữ liệu bằng GROUP BY gộp theo bảng (không N+1), lọc role/q không dấu và không lộ matKhauHash', async () => {
      const ckNoi = { id: 1, tenChuyenKhoa: 'Nội tổng quát', hoatDong: true };
      const bs1: BacSiGia = {
        id: 11,
        chuyenKhoa: ckNoi,
        giaKham: 150000,
        hocVi: 'BS.CKI',
        chucVu: null,
        theManh: 'Tim mạch',
        soNamKinhNghiem: 8,
        gioiThieu: null,
      };
      const bs2: BacSiGia = {
        id: 12,
        chuyenKhoa: ckNoi,
        giaKham: 180000,
        hocVi: null,
        chucVu: null,
        theManh: null,
        soNamKinhNghiem: 3,
        gioiThieu: null,
      };
      const taiKhoans: TaiKhoanGia[] = [
        {
          id: 1, tenDangNhap: 'admin', matKhauHash: 'hash-bi-mat', email: 'admin@gmail.com',
          hoTen: 'Quản Trị', trangThai: TrangThaiTaiKhoan.ACTIVE, lanDangNhapCuoi: new Date(),
          vaiTro: { id: 6, maVaiTro: 'ADMIN' },
        },
        {
          id: 2, tenDangNhap: 'letan1', matKhauHash: 'hash-bi-mat', email: 'letan1@gmail.com',
          hoTen: 'Lê Tân A', trangThai: TrangThaiTaiKhoan.ACTIVE, lanDangNhapCuoi: null,
          vaiTro: { id: 2, maVaiTro: 'LE_TAN' },
        },
        {
          id: 3, tenDangNhap: 'bacsi.binh', matKhauHash: 'hash-bi-mat', email: 'binh@gmail.com',
          hoTen: 'Trần Bình', trangThai: TrangThaiTaiKhoan.ACTIVE, lanDangNhapCuoi: null,
          vaiTro: { id: 3, maVaiTro: 'BAC_SI' }, bacSi: bs1,
        },
        {
          id: 4, tenDangNhap: 'bacsi.an', matKhauHash: 'hash-bi-mat', email: 'an@gmail.com',
          hoTen: 'Nguyễn Văn Ân', trangThai: TrangThaiTaiKhoan.LOCKED, lanDangNhapCuoi: null,
          vaiTro: { id: 3, maVaiTro: 'BAC_SI' }, bacSi: bs2,
        },
        {
          id: 5, tenDangNhap: 'bn1', matKhauHash: 'hash-bi-mat', email: 'bn1@gmail.com',
          hoTen: 'Bệnh Nhân 1', trangThai: TrangThaiTaiKhoan.ACTIVE, lanDangNhapCuoi: null,
          vaiTro: { id: 1, maVaiTro: 'BENH_NHAN' }, benhNhan: { id: 51, taiKhoanId: 5 },
        },
        {
          id: 6, tenDangNhap: 'bn2', matKhauHash: 'hash-bi-mat', email: 'bn2@gmail.com',
          hoTen: 'Bệnh Nhân 2', trangThai: TrangThaiTaiKhoan.ACTIVE, lanDangNhapCuoi: null,
          vaiTro: { id: 1, maVaiTro: 'BENH_NHAN' }, benhNhan: { id: 52, taiKhoanId: 6 },
        },
      ];

      const { svc, repoLichHen, repoDonThuoc, repoHoaDon } = taoMoiTruong({
        taiKhoans,
        bacSis: [bs1, bs2],
        lichHens: [
          { id: 1, benhNhanId: 51, bacSiId: 11, ngayKham: '2026-11-25', trangThai: TrangThaiLichHen.DA_DAT },
        ],
      });

      const ds = await svc.layDanhSach();
      expect(ds).toHaveLength(6);
      // Không lộ matKhauHash trong từng item
      for (const item of ds) {
        expect('matKhauHash' in item).toBe(false);
        expect('password' in item).toBe(false);
      }

      // 2 bệnh nhân và 2 bác sĩ nhưng mỗi chiều đếm chỉ gọi createQueryBuilder ĐÚNG 1 lần (GROUP BY)
      expect(repoLichHen.createQueryBuilder).toHaveBeenCalledTimes(2);
      expect(repoDonThuoc.createQueryBuilder).not.toHaveBeenCalled();
      expect(repoHoaDon.createQueryBuilder).not.toHaveBeenCalled();

      // Lọc theo role và q không dấu
      const chiBacSi = await svc.layDanhSach('BAC_SI', 'van an');
      expect(chiBacSi).toHaveLength(1);
      expect(chiBacSi[0]).toMatchObject({
        username: 'bacsi.an',
        locked: true,
        canDelete: true,
        doctor: {
          id: 12,
          specialtyId: 1,
          specialty: 'Nội tổng quát',
          price: 180000,
          experienceYears: 3,
        },
      });

      await expect(svc.layDanhSach('KHONG_HOP_LE')).rejects.toThrow('Vai trò không hợp lệ.');
    });
  });

  describe('GET /admin/accounts/suggest-username', () => {
    it('gợi ý bacsi.<tên>, bỏ tiền tố BS., tăng hậu tố 2, 3 khi trùng', async () => {
      const { svc } = taoMoiTruong({
        taiKhoans: [
          {
            id: 1, tenDangNhap: 'bacsi.a', email: 'a@gmail.com', hoTen: 'A',
            trangThai: TrangThaiTaiKhoan.ACTIVE, lanDangNhapCuoi: null, vaiTro: { id: 3, maVaiTro: 'BAC_SI' },
          },
          {
            id: 2, tenDangNhap: 'bacsi.a2', email: 'a2@gmail.com', hoTen: 'A2',
            trangThai: TrangThaiTaiKhoan.ACTIVE, lanDangNhapCuoi: null, vaiTro: { id: 3, maVaiTro: 'BAC_SI' },
          },
        ],
      });

      await expect(svc.goiYTenDangNhap('Nguyễn Văn An')).resolves.toEqual({ username: 'bacsi.an' });
      await expect(svc.goiYTenDangNhap('Nguyễn Văn A')).resolves.toEqual({ username: 'bacsi.a3' });
      await expect(svc.goiYTenDangNhap('BS. Trần Thị Đẹp')).resolves.toEqual({ username: 'bacsi.dep' });
    });
  });

  describe('POST /admin/accounts — tạo nhân viên', () => {
    it('tạo lễ tân thành công với mật khẩu mặc định 123456 được băm bcrypt', async () => {
      const { svc, getDanhSachTk } = taoMoiTruong();

      const kq = await svc.taoTaiKhoan({
        fullName: 'Phạm Thị Lan',
        username: 'Letan.Lan',
        email: 'Lan@Gmail.com',
        role: 'LE_TAN',
      });

      expect(kq).toMatchObject({
        username: 'letan.lan',
        email: 'lan@gmail.com',
        role: 'LE_TAN',
        canDelete: true,
        doctor: null,
      });
      const luu = getDanhSachTk()[0];
      expect(luu.matKhauHash).toBeDefined();
      expect(await bcrypt.compare('123456', luu.matKhauHash!)).toBe(true);
    });

    it('tạo bác sĩ tạo cả tai_khoan và bac_si trong 1 transaction, bỏ tiền tố BS.', async () => {
      const { svc, getDanhSachTk, getDanhSachBs } = taoMoiTruong();

      const kq = await svc.taoTaiKhoan({
        fullName: 'BS. Nguyễn Văn Minh',
        username: 'bacsi.minh',
        email: 'minh@gmail.com',
        role: 'BAC_SI',
        specialty: 'Nội tổng quát',
        price: 200000,
        title: 'ThS.BS',
        experienceYears: 10,
      });

      expect(kq.fullName).toBe('Nguyễn Văn Minh');
      expect(kq.doctor).toMatchObject({
        specialty: 'Nội tổng quát',
        price: 200000,
        title: 'ThS.BS',
        experienceYears: 10,
      });
      expect(getDanhSachTk()).toHaveLength(1);
      expect(getDanhSachBs()).toHaveLength(1);
    });

    it('rollback hoàn toàn nếu lưu bac_si lỗi giữa chừng -> không để lại tai_khoan mồ côi', async () => {
      const { svc, getDanhSachTk, getDanhSachBs } = taoMoiTruong({ loiKhiLuuBacSi: true });

      await expect(
        svc.taoTaiKhoan({
          fullName: 'Nguyễn Văn Lỗi',
          username: 'bacsi.loi',
          email: 'loi@gmail.com',
          role: 'BAC_SI',
          specialty: 'Nội tổng quát',
          price: 150000,
        }),
      ).rejects.toThrow('Lỗi DB giả lập khi lưu bác sĩ');

      expect(getDanhSachTk()).toHaveLength(0);
      expect(getDanhSachBs()).toHaveLength(0);
    });

    it('từ chối dữ liệu đầu vào sai hoặc trùng lặp với đúng câu thông báo', async () => {
      const { svc } = taoMoiTruong({
        taiKhoans: [
          {
            id: 1, tenDangNhap: 'letan1', email: 'trung@gmail.com', hoTen: 'Lễ tân 1',
            trangThai: TrangThaiTaiKhoan.ACTIVE, lanDangNhapCuoi: null, vaiTro: { id: 2, maVaiTro: 'LE_TAN' },
          },
        ],
      });

      await expect(
        svc.taoTaiKhoan({ fullName: 'A', username: 'user1', email: 'a@g.vn', role: 'BENH_NHAN' }),
      ).rejects.toThrow('Vai trò không hợp lệ.');
      await expect(
        svc.taoTaiKhoan({ fullName: 'A', username: 'user1', email: 'a@g.vn', role: 'ADMIN' }),
      ).rejects.toThrow('Vai trò không hợp lệ.');
      await expect(
        svc.taoTaiKhoan({ fullName: 'A', username: 'user1', email: 'a@g.vn', role: 'LE_TAN' }),
      ).rejects.toThrow('Vui lòng nhập họ và tên nhân viên.');
      await expect(
        svc.taoTaiKhoan({ fullName: 'Nguyễn A', username: 'ab', email: 'a@g.vn', role: 'LE_TAN' }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        svc.taoTaiKhoan({ fullName: 'Nguyễn A', username: 'user1', email: 'sai-email', role: 'LE_TAN' }),
      ).rejects.toThrow('Địa chỉ Gmail chưa đúng định dạng.');
      await expect(
        svc.taoTaiKhoan({ fullName: 'Nguyễn A', username: 'letan1', email: 'moi@g.vn', role: 'LE_TAN' }),
      ).rejects.toThrow(ConflictException);
      await expect(
        svc.taoTaiKhoan({ fullName: 'Nguyễn A', username: 'user2', email: 'trung@gmail.com', role: 'LE_TAN' }),
      ).rejects.toThrow('Gmail này đã được dùng cho tài khoản khác.');
      await expect(
        svc.taoTaiKhoan({
          fullName: 'Bác sĩ A', username: 'bacsi.a', email: 'bsa@g.vn', role: 'BAC_SI',
          specialty: 'Không có khoa này', price: 100000,
        }),
      ).rejects.toThrow('Vui lòng chọn chuyên khoa của bác sĩ.');
      await expect(
        svc.taoTaiKhoan({
          fullName: 'Bác sĩ A', username: 'bacsi.a', email: 'bsa@g.vn', role: 'BAC_SI',
          specialty: 'Nội tổng quát', price: -5000,
        }),
      ).rejects.toThrow('Tiền khám phải là số nguyên từ 0 đến 100.000.000.');
      await expect(
        svc.taoTaiKhoan({
          fullName: 'Bác sĩ A', username: 'bacsi.a', email: 'bsa@g.vn', role: 'BAC_SI',
          specialty: 'Nội tổng quát', price: 150000, experienceYears: 85,
        }),
      ).rejects.toThrow('Số năm kinh nghiệm phải là số nguyên từ 0 đến 80.');
    });
  });

  describe('POST /admin/accounts/:id/lock — khóa / mở khóa', () => {
    it('chặn khóa bác sĩ nếu còn lịch sắp tới DA_DAT/DA_DEN (409)', async () => {
      const ck = { id: 1, tenChuyenKhoa: 'Nội tổng quát', hoatDong: true };
      const bs: BacSiGia = {
        id: 21, chuyenKhoa: ck, giaKham: 150000, hocVi: null, chucVu: null,
        theManh: null, soNamKinhNghiem: null, gioiThieu: null,
      };
      const { svc } = taoMoiTruong({
        homNay: '2026-11-24',
        bacSis: [bs],
        taiKhoans: [
          {
            id: 20, tenDangNhap: 'bs20', email: 'bs20@g.vn', hoTen: 'BS 20',
            trangThai: TrangThaiTaiKhoan.ACTIVE, lanDangNhapCuoi: null,
            vaiTro: { id: 3, maVaiTro: 'BAC_SI' }, bacSi: bs,
          },
        ],
        lichHens: [
          { id: 1, benhNhanId: 50, bacSiId: 21, ngayKham: '2026-11-24', trangThai: TrangThaiLichHen.DA_DEN },
          { id: 2, benhNhanId: 51, bacSiId: 21, ngayKham: '2026-11-23', trangThai: TrangThaiLichHen.DA_DAT },
        ],
      });

      await expect(svc.khoaMoKhoa(20, 999)).rejects.toThrow(
        'Bác sĩ này còn 1 lịch hẹn chưa khám. Hãy cho khám xong hoặc đổi/hủy các lịch đó trước khi khóa.',
      );
    });

    it('không chặn nếu chỉ có lịch quá khứ hoặc đã hủy; khóa đúng thứ tự BacSi->TaiKhoan, mở khóa và JwtStrategy từ chối ngay', async () => {
      const ck = { id: 1, tenChuyenKhoa: 'Nội tổng quát', hoatDong: true };
      const bs: BacSiGia = {
        id: 21, chuyenKhoa: ck, giaKham: 150000, hocVi: null, chucVu: null,
        theManh: null, soNamKinhNghiem: null, gioiThieu: null,
      };
      const { svc, getDanhSachTk, thuTuKhoaTrongTx } = taoMoiTruong({
        homNay: '2026-11-24',
        bacSis: [bs],
        taiKhoans: [
          {
            id: 20, tenDangNhap: 'bs20', email: 'bs20@g.vn', hoTen: 'BS 20',
            trangThai: TrangThaiTaiKhoan.ACTIVE, lanDangNhapCuoi: null,
            vaiTro: { id: 3, maVaiTro: 'BAC_SI' }, bacSi: bs,
          },
          {
            id: 99, tenDangNhap: 'admin', email: 'ad@g.vn', hoTen: 'Admin',
            trangThai: TrangThaiTaiKhoan.ACTIVE, lanDangNhapCuoi: null,
            vaiTro: { id: 6, maVaiTro: 'ADMIN' },
          },
          {
            id: 98, tenDangNhap: 'admin2', email: 'ad2@g.vn', hoTen: 'Admin 2',
            trangThai: TrangThaiTaiKhoan.ACTIVE, lanDangNhapCuoi: null,
            vaiTro: { id: 6, maVaiTro: 'ADMIN' },
          },
        ],
        lichHens: [
          { id: 1, benhNhanId: 50, bacSiId: 21, ngayKham: '2026-11-23', trangThai: TrangThaiLichHen.DA_DAT },
          { id: 2, benhNhanId: 51, bacSiId: 21, ngayKham: '2026-11-25', trangThai: TrangThaiLichHen.DA_HUY },
        ],
      });

      await expect(svc.khoaMoKhoa(99, 99)).rejects.toThrow('Bạn không thể tự khóa tài khoản của mình.');
      await expect(svc.khoaMoKhoa(98, 99)).rejects.toThrow('Không khóa tài khoản quản trị viên.');

      const daKhoa = await svc.khoaMoKhoa(20, 99);
      expect(daKhoa).toEqual({ id: 20, locked: true });
      expect(thuTuKhoaTrongTx).toEqual(['BacSi:21', 'TaiKhoan:20']);

      // Kiểm tra token của tài khoản vừa bị khóa bị JwtStrategy từ chối 401 ngay
      const strategy = new JwtStrategy(
        { get: vi.fn().mockReturnValue('secret') } as unknown as ConfigService,
        {
          findOne: vi.fn(async () => getDanhSachTk().find((x) => x.id === 20) ?? null),
        } as unknown as Repository<TaiKhoan>,
      );
      await expect(strategy.validate({ sub: 20, role: 'BAC_SI' })).rejects.toBeInstanceOf(
        UnauthorizedException,
      );

      // Mở khóa lại
      const moKhoa = await svc.khoaMoKhoa(20, 99);
      expect(moKhoa).toEqual({ id: 20, locked: false });
      await expect(strategy.validate({ sub: 20, role: 'BAC_SI' })).resolves.toEqual({
        id: 20,
        role: 'BAC_SI',
      });
    });
  });

  describe('DELETE /admin/accounts/:id — xóa tài khoản chưa có dữ liệu', () => {
    it('chặn xóa tài khoản đã có dữ liệu, admin hoặc tự xóa', async () => {
      const ck = { id: 1, tenChuyenKhoa: 'Nội tổng quát', hoatDong: true };
      const bs: BacSiGia = {
        id: 31, chuyenKhoa: ck, giaKham: 150000, hocVi: null, chucVu: null,
        theManh: null, soNamKinhNghiem: null, gioiThieu: null,
      };
      const { svc } = taoMoiTruong({
        bacSis: [bs],
        taiKhoans: [
          {
            id: 30, tenDangNhap: 'bs30', email: 'bs30@g.vn', hoTen: 'BS 30',
            trangThai: TrangThaiTaiKhoan.ACTIVE, lanDangNhapCuoi: null,
            vaiTro: { id: 3, maVaiTro: 'BAC_SI' }, bacSi: bs,
          },
          {
            id: 32, tenDangNhap: 'lt32', email: 'lt32@g.vn', hoTen: 'Lễ tân 32',
            trangThai: TrangThaiTaiKhoan.ACTIVE, lanDangNhapCuoi: new Date(),
            vaiTro: { id: 2, maVaiTro: 'LE_TAN' },
          },
          {
            id: 99, tenDangNhap: 'admin', email: 'ad@g.vn', hoTen: 'Admin',
            trangThai: TrangThaiTaiKhoan.ACTIVE, lanDangNhapCuoi: null,
            vaiTro: { id: 6, maVaiTro: 'ADMIN' },
          },
          {
            id: 98, tenDangNhap: 'admin2', email: 'ad2@g.vn', hoTen: 'Admin 2',
            trangThai: TrangThaiTaiKhoan.ACTIVE, lanDangNhapCuoi: null,
            vaiTro: { id: 6, maVaiTro: 'ADMIN' },
          },
        ],
        lichHens: [
          { id: 1, benhNhanId: 60, bacSiId: 31, ngayKham: '2026-11-20', trangThai: TrangThaiLichHen.DA_KHAM },
        ],
      });

      await expect(svc.xoaTaiKhoan(99, 99)).rejects.toThrow('Bạn không thể tự xóa tài khoản của mình.');
      await expect(svc.xoaTaiKhoan(98, 99)).rejects.toThrow('Không xóa tài khoản quản trị viên.');
      await expect(svc.xoaTaiKhoan(30, 99)).rejects.toThrow('Đã có 1 lịch hẹn, chỉ có thể khóa.');
      await expect(svc.xoaTaiKhoan(32, 99)).rejects.toThrow(
        'Đã từng đăng nhập làm việc, chỉ có thể khóa.',
      );
    });

    it('xóa sạch tài khoản bác sĩ rỗng (lich_lam_viec, bac_si, thong_bao, otp_code, tai_khoan) và bệnh nhân rỗng', async () => {
      const ck = { id: 1, tenChuyenKhoa: 'Nội tổng quát', hoatDong: true };
      const bs: BacSiGia = {
        id: 41, chuyenKhoa: ck, giaKham: 150000, hocVi: null, chucVu: null,
        theManh: null, soNamKinhNghiem: null, gioiThieu: null,
      };
      const { svc, thuTuKhoaTrongTx, lenhXoa, getDanhSachTk } = taoMoiTruong({
        bacSis: [bs],
        taiKhoans: [
          {
            id: 40, tenDangNhap: 'bs40', email: 'BS40@g.vn', hoTen: 'BS 40',
            trangThai: TrangThaiTaiKhoan.ACTIVE, lanDangNhapCuoi: null,
            vaiTro: { id: 3, maVaiTro: 'BAC_SI' }, bacSi: bs,
          },
          {
            id: 42, tenDangNhap: 'bn42', email: 'bn42@g.vn', hoTen: 'BN 42',
            trangThai: TrangThaiTaiKhoan.ACTIVE, lanDangNhapCuoi: null,
            vaiTro: { id: 1, maVaiTro: 'BENH_NHAN' }, benhNhan: { id: 402, taiKhoanId: 42 },
          },
        ],
      });

      await expect(svc.xoaTaiKhoan(40, 99)).resolves.toEqual({ id: 40, deleted: true });
      expect(thuTuKhoaTrongTx).toEqual(['BacSi:41', 'TaiKhoan:40']);
      expect(lenhXoa).toEqual([
        { entity: LichLamViec, where: { bacSiId: 41 } },
        { entity: BacSi, where: { id: 41 } },
        { entity: ThongBao, where: { taiKhoanId: 40 } },
        { entity: OtpCode, where: { email: 'bs40@g.vn' } },
        { entity: TaiKhoan, where: { id: 40 } },
      ]);

      await expect(svc.xoaTaiKhoan(42, 99)).resolves.toEqual({ id: 42, deleted: true });
      expect(lenhXoa).toContainEqual({ entity: BenhNhan, where: { id: 402 } });
      expect(getDanhSachTk()).toHaveLength(0);
    });
  });

  describe('PATCH /admin/doctors/:id — sửa thông tin bác sĩ', () => {
    it('cập nhật tên, chuyên khoa, giá khám, xóa trắng hồ sơ bằng "" thành null và không đổi hóa đơn cũ', async () => {
      const ck = { id: 1, tenChuyenKhoa: 'Nội tổng quát', hoatDong: true };
      const bs: BacSiGia = {
        id: 51,
        taiKhoanId: 50,
        chuyenKhoa: ck,
        giaKham: 150000,
        hocVi: 'ThS.BS',
        chucVu: 'Trưởng khoa',
        theManh: 'Tim mạch',
        soNamKinhNghiem: 10,
        gioiThieu: 'Kinh nghiệm lâu năm',
      };
      const hoaDonCu = { id: 1, thuNganId: 70, tienKham: 150000 };
      const { svc, danhSachHd } = taoMoiTruong({
        bacSis: [bs],
        taiKhoans: [
          {
            id: 50, tenDangNhap: 'bs50', email: 'bs50@g.vn', hoTen: 'Trần Văn Cũ',
            trangThai: TrangThaiTaiKhoan.ACTIVE, lanDangNhapCuoi: null,
            vaiTro: { id: 3, maVaiTro: 'BAC_SI' }, bacSi: bs,
          },
        ],
        hoaDons: [hoaDonCu],
      });

      const kq = await svc.suaBacSi(51, {
        fullName: 'BS. Trần Văn Mới',
        specialty: 'Nhi khoa',
        price: 250000,
        title: '   ',
        intro: null,
      });

      expect(kq).toEqual({
        id: 51,
        fullName: 'Trần Văn Mới',
        specialtyId: 2,
        specialty: 'Nhi khoa',
        price: 250000,
        title: null,
        position: 'Trưởng khoa',
        strengths: 'Tim mạch',
        experienceYears: 10,
        intro: null,
      });
      // Giá khám trong hóa đơn cũ đã chụp không bị thay đổi
      expect(danhSachHd[0].tienKham).toBe(150000);

      await expect(svc.suaBacSi(51, { specialty: 'Ngừng hoạt động' })).rejects.toThrow(
        'Chuyên khoa không hợp lệ.',
      );
      await expect(svc.suaBacSi(51, { price: -1 })).rejects.toThrow(
        'Tiền khám phải là số nguyên từ 0 đến 100.000.000.',
      );
    });
  });

  describe('RolesGuard trên QuanTriTaiKhoanController', () => {
    it('chặn 403 mọi vai trò khác ADMIN và cho phép ADMIN', () => {
      const guard = new RolesGuard(new Reflector());
      const handler = Object.getOwnPropertyDescriptor(
        QuanTriTaiKhoanController.prototype,
        'layDanhSach',
      )?.value;
      const taoCtx = (role?: string) =>
        ({
          getHandler: () => handler,
          getClass: () => QuanTriTaiKhoanController,
          switchToHttp: () => ({
            getRequest: () => ({ user: role ? { id: 1, role } : undefined }),
          }),
        }) as never;

      expect(() => guard.canActivate(taoCtx('BAC_SI'))).toThrow(ForbiddenException);
      expect(() => guard.canActivate(taoCtx('LE_TAN'))).toThrow(ForbiddenException);
      expect(() => guard.canActivate(taoCtx('BENH_NHAN'))).toThrow(ForbiddenException);
      expect(guard.canActivate(taoCtx('ADMIN'))).toBe(true);
    });
  });
});
