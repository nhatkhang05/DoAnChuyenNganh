
import 'reflect-metadata';
import { describe, it, expect, vi } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { LeTanService } from '../src/le-tan/le-tan.service.js';
import { LeTanController } from '../src/le-tan/le-tan.controller.js';
import { LichHenService } from '../src/lich-hen/lich-hen.service.js';
import { KhamBenhService } from '../src/kham-benh/kham-benh.service.js';
import { RolesGuard } from '../src/auth/roles.guard.js';
import { LichHen, LoaiDat, TrangThaiLichHen } from '../src/lich-hen/lich-hen.entity.js';
import { BenhNhan } from '../src/benh-nhan/benh-nhan.entity.js';
import { BacSi } from '../src/bac-si/bac-si.entity.js';
import { LichLamViec, TrangThaiCa } from '../src/lich-lam-viec/lich-lam-viec.entity.js';
import { TrangThaiTaiKhoan } from '../src/tai-khoan/tai-khoan.entity.js';
import { ThoiGianService } from '../src/dung-chung/thoi-gian.service.js';
import { chuanHoaGio } from '../src/dung-chung/quy-tac-lich.js';

interface LichBoNho {
  id: number;
  benhNhanId: number;
  bacSiId: number;
  ngayKham: string;
  gioKham: string;
  gioDen: string | null;
  soThuTu: number | null;
  loaiDat: LoaiDat;
  lyDoKham: string | null;
  lyDoHuy: string | null;
  trangThai: TrangThaiLichHen;
}

function taoMoiTruong(cauHinh: {
  gioGiaLap?: string;
  lichBanDau?: LichBoNho[];
  truocKhiCapNhatTrongTx?: (ds: LichBoNho[]) => void;
} = {}) {
  const config = { get: vi.fn(() => cauHinh.gioGiaLap ?? '2026-11-24T09:00:00') } as unknown as ConfigService;
  const thoiGian = new ThoiGianService(config);

  const bacSiMap: Record<number, { id: number; taiKhoanId: number; taiKhoan: { id: number; hoTen: string; trangThai: TrangThaiTaiKhoan }; chuyenKhoa: { id: number; tenChuyenKhoa: string } }> = {
    1: {
      id: 1,
      taiKhoanId: 11,
      taiKhoan: { id: 11, hoTen: 'Nguyễn Minh Anh', trangThai: TrangThaiTaiKhoan.ACTIVE },
      chuyenKhoa: { id: 1, tenChuyenKhoa: 'Nội tổng quát' },
    },
  };

  const benhNhanMap: Record<number, { id: number; taiKhoanId: number | null; hoTen: string; soDienThoai: string; namSinh: number | null; gioiTinh: null }> = {
    100: { id: 100, taiKhoanId: 21, hoTen: 'Nguyễn Văn A', soDienThoai: '0901111111', namSinh: 1995, gioiTinh: null },
    101: { id: 101, taiKhoanId: 22, hoTen: 'Trần Văn B', soDienThoai: '0902222222', namSinh: 1996, gioiTinh: null },
    102: { id: 102, taiKhoanId: 23, hoTen: 'Lê Thị C', soDienThoai: '0903333333', namSinh: 1997, gioiTinh: null },
    103: { id: 103, taiKhoanId: 24, hoTen: 'Phạm Văn D', soDienThoai: '0904444444', namSinh: 1998, gioiTinh: null },
    104: { id: 104, taiKhoanId: null, hoTen: 'Khách Vãng Lai', soDienThoai: '0905555555', namSinh: 1990, gioiTinh: null },
  };

  const caList = [
    {
      id: 1,
      bacSiId: 1,
      ngay: '2026-11-24',
      gioBatDau: '08:00:00',
      gioKetThuc: '11:30:00',
      thoiLuongPhut: 30,
      trangThai: TrangThaiCa.LAM,
    },
  ];

  const danhSachLich: LichBoNho[] = (cauHinh.lichBanDau ?? []).map((l) => ({ ...l }));
  let idTiep = danhSachLich.reduce((m, l) => Math.max(m, l.id), 0) + 1;
  const khoaCalls: Array<{ entity: unknown; options: unknown }> = [];
  const thongBaoCalls: unknown[] = [];

  const ganQuanHe = (lh: LichBoNho) => ({
    ...lh,
    bacSi: bacSiMap[lh.bacSiId],
    benhNhan: benhNhanMap[lh.benhNhanId],
    phieuKham: null,
  });

  const locLich = (where: Record<string, any>) =>
    danhSachLich
      .filter((lh) => {
        if (where.id !== undefined) {
          if (typeof where.id === 'number' && lh.id !== where.id) return false;
          if (where.id?._type === 'not' && lh.id === where.id._value) return false;
        }
        if (where.bacSiId !== undefined && lh.bacSiId !== where.bacSiId) return false;
        if (where.benhNhanId !== undefined) {
          if (typeof where.benhNhanId === 'number' && lh.benhNhanId !== where.benhNhanId) return false;
          if (where.benhNhanId?._type === 'in' && !(where.benhNhanId._value as number[]).includes(lh.benhNhanId)) return false;
        }
        if (where.ngayKham !== undefined) {
          if (where.ngayKham._type === 'moreThanOrEqual') {
            if (lh.ngayKham < where.ngayKham._value) return false;
          } else if (where.ngayKham._type === 'lessThan') {
            if (!(lh.ngayKham < where.ngayKham._value)) return false;
          } else if (lh.ngayKham !== where.ngayKham) {
            return false;
          }
        }
        if (where.gioKham !== undefined && chuanHoaGio(lh.gioKham) !== chuanHoaGio(where.gioKham)) return false;
        if (where.soThuTu?._type === 'not' && where.soThuTu._value?._type === 'isNull') {
          if (lh.soThuTu === null) return false;
        }
        if (where.trangThai !== undefined) {
          if (typeof where.trangThai === 'string' && lh.trangThai !== where.trangThai) return false;
          if (where.trangThai?._type === 'in' && !(where.trangThai._value as TrangThaiLichHen[]).includes(lh.trangThai)) {
            return false;
          }
          if (where.trangThai?._type === 'not' && where.trangThai._value?._type === 'in') {
            if ((where.trangThai._value._value as TrangThaiLichHen[]).includes(lh.trangThai)) return false;
          }
        }
        return true;
      })
      .map(ganQuanHe);

  const repoLichHen = {
    find: vi.fn(async (opts: { where: Record<string, any> }) => locLich(opts.where)),
    findOneBy: vi.fn(async (where: { id?: number; benhNhanId?: number }) => {
      const found = danhSachLich.find(
        (x) =>
          (where.id === undefined || x.id === where.id) &&
          (where.benhNhanId === undefined || x.benhNhanId === where.benhNhanId),
      );
      return found ? { ...found } : null;
    }),
  };

  const repoBenhNhan = {
    findOneBy: vi.fn(async (where: { taiKhoanId?: number; id?: number }) =>
      Object.values(benhNhanMap).find(
        (bn) =>
          (where.taiKhoanId === undefined || bn.taiKhoanId === where.taiKhoanId) &&
          (where.id === undefined || bn.id === where.id),
      ) ?? null,
    ),
  };

  const repoBacSi = {
    findOne: vi.fn(async (opts: { where: { id?: number; taiKhoanId?: number } }) =>
      Object.values(bacSiMap).find(
        (bs) =>
          (opts.where.id === undefined || bs.id === opts.where.id) &&
          (opts.where.taiKhoanId === undefined || bs.taiKhoanId === opts.where.taiKhoanId),
      ) ?? null,
    ),
  };

  const repoCa = {
    find: vi.fn(async (opts: { where: { bacSiId: number; ngay: string; trangThai: TrangThaiCa } }) =>
      caList.filter(
        (c) => c.bacSiId === opts.where.bacSiId && c.ngay === opts.where.ngay && c.trangThai === opts.where.trangThai,
      ),
    ),
  };

  const repoThuoc = {};

  const dataSource = {
    transaction: vi.fn(async (cb: (em: unknown) => Promise<unknown>) => {
      const em = {
        findOne: vi.fn(async (entity: unknown, opts: { where: Record<string, any>; order?: { soThuTu?: 'DESC' }; lock?: { mode: string } }) => {
          if (opts.lock?.mode) khoaCalls.push({ entity, options: opts });
          if (entity === BacSi) return bacSiMap[opts.where.id] ?? null;
          if (entity === BenhNhan) return benhNhanMap[opts.where.id] ?? null;
          if (entity === LichHen) {
            const ds = locLich(opts.where);
            if (opts.order?.soThuTu === 'DESC') {
              ds.sort((a, b) => (b.soThuTu ?? 0) - (a.soThuTu ?? 0));
            }
            return ds[0] ? { ...ds[0] } : null;
          }
          return null;
        }),
        find: vi.fn(async (entity: unknown, opts: { where: Record<string, any> }) => {
          if (entity === LichLamViec) return repoCa.find(opts as any);
          if (entity === LichHen) return locLich(opts.where);
          return [];
        }),
        count: vi.fn(async (_entity: unknown, opts: { where: Record<string, any> }) => locLich(opts.where).length),
        update: vi.fn(async (entity: unknown, where: { id: number; trangThai?: TrangThaiLichHen }, patch: Partial<LichBoNho>) => {
          if (entity !== LichHen) return { affected: 0 };
          cauHinh.truocKhiCapNhatTrongTx?.(danhSachLich);
          const idx = danhSachLich.findIndex(
            (x) => x.id === where.id && (where.trangThai === undefined || x.trangThai === where.trangThai),
          );
          if (idx < 0) return { affected: 0 };
          danhSachLich[idx] = { ...danhSachLich[idx], ...patch };
          return { affected: 1 };
        }),
        create: vi.fn((_entity: unknown, data: Partial<LichBoNho>) => ({
          id: 0,
          gioDen: null,
          soThuTu: null,
          lyDoHuy: null,
          ...data,
        })),
        save: vi.fn(async (entity: unknown, obj: any) => {
          if (entity !== LichHen) {
            thongBaoCalls.push({ entity, obj });
            return obj;
          }
          if (!obj.id) {
            const moi = { ...obj, id: idTiep++ };
            danhSachLich.push(moi);
            return moi;
          }
          const idx = danhSachLich.findIndex((x) => x.id === obj.id);
          if (idx >= 0) danhSachLich[idx] = { ...obj };
          return obj;
        }),
      };
      return cb(em);
    }),
  };

  const svc = new LeTanService(
    repoLichHen as any,
    repoBenhNhan as any,
    repoBacSi as any,
    repoCa as any,
    thoiGian,
    dataSource as any,
  );
  const lichHenSvc = new LichHenService(
    repoLichHen as any,
    repoBenhNhan as any,
    repoBacSi as any,
    repoCa as any,
    thoiGian,
    dataSource as any,
  );
  const khamBenhSvc = new KhamBenhService(
    repoLichHen as any,
    repoBacSi as any,
    repoThuoc as any,
    thoiGian,
    dataSource as any,
  );

  return { svc, lichHenSvc, khamBenhSvc, danhSachLich, khoaCalls, thongBaoCalls };
}

describe('LeTanService – Bước 5c: hoàn tác đã đến & hủy lượt khám', () => {
  it('undo-arrival thành công: về DA_DAT, số và giờ đến thành NULL, khóa BacSi trước LichHen, bấm lại cấp số mới lớn hơn', async () => {
    const { svc, lichHenSvc, khamBenhSvc, danhSachLich, khoaCalls } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:00:00',
      lichBanDau: [
        {
          id: 1, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:30:00',
          gioDen: '08:50:00', soThuTu: 1, loaiDat: LoaiDat.ONLINE, lyDoKham: 'Ho', lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DEN,
        },
        {
          id: 2, benhNhanId: 101, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '10:00:00',
          gioDen: '08:55:00', soThuTu: 2, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DEN,
        },
      ],
    });

    const kq = await svc.hoanTacDen(2);
    expect(kq).toEqual({
      id: 2,
      status: TrangThaiLichHen.DA_DAT,
      queueNo: null,
      arrivedAt: null,
    });
    expect(danhSachLich[1]).toMatchObject({
      trangThai: TrangThaiLichHen.DA_DAT,
      soThuTu: null,
      gioDen: null,
    });

    expect(khoaCalls[0].entity).toBe(BacSi);
    expect(khoaCalls[1].entity).toBe(LichHen);

    const hangCho = await khamBenhSvc.layHangCho(11);
    expect(hangCho.map((x) => x.id)).toEqual([1]);

    const homNay = await svc.layDanhSachHomNay();
    expect(homNay.find((x) => x.id === 2)).toMatchObject({
      status: TrangThaiLichHen.DA_DAT,
      queueNo: null,
      arrivedAt: null,
    });

    const cuaToi = await lichHenSvc.layLichCuaToi(22);
    expect(cuaToi[0].status).toBe(TrangThaiLichHen.DA_DAT);
    const daDoi = await lichHenSvc.doiLich(2, { doctorId: 1, date: '2026-11-24', time: '10:30' }, 22);
    expect(daDoi.time).toBe('10:30');

    const denLai = await svc.xacNhanDen(2);
    expect(denLai.queueNo).toBe(3);
  });

  it('undo-arrival bị từ chối: không tồn tại, vãng lai, ngày khác, DA_DAT, DANG_KHAM, DA_KHAM, DA_HUY, gọi 2 lần, hoặc đổi trạng thái song song', async () => {
    const { svc, danhSachLich } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:00:00',
      lichBanDau: [
        {
          id: 10, benhNhanId: 104, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:00:00',
          gioDen: '08:50:00', soThuTu: 1, loaiDat: LoaiDat.VANG_LAI, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DEN,
        },
        {
          id: 11, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '09:00:00',
          gioDen: '08:50:00', soThuTu: 1, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DEN,
        },
        {
          id: 12, benhNhanId: 101, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:30:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DAT,
        },
        {
          id: 13, benhNhanId: 102, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:30:00',
          gioDen: '09:00:00', soThuTu: 2, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DANG_KHAM,
        },
        {
          id: 14, benhNhanId: 103, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '08:30:00',
          gioDen: '08:20:00', soThuTu: 3, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_KHAM,
        },
        {
          id: 15, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '10:00:00',
          gioDen: '09:00:00', soThuTu: 4, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: 'Hủy',
          trangThai: TrangThaiLichHen.DA_HUY,
        },
        {
          id: 16, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '10:30:00',
          gioDen: '09:00:00', soThuTu: 5, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DEN,
        },
      ],
    });

    await expect(svc.hoanTacDen(999)).rejects.toThrow(NotFoundException);
    await expect(svc.hoanTacDen(10)).rejects.toBeInstanceOf(BadRequestException);
    await expect(svc.hoanTacDen(10)).rejects.toThrow(
      'Khám vãng lai không hoàn tác được, hãy chọn "Hủy lượt khám".',
    );
    await expect(svc.hoanTacDen(11)).rejects.toThrow('Chỉ hoàn tác được lịch của hôm nay.');
    await expect(svc.hoanTacDen(12)).rejects.toThrow('Chỉ hoàn tác được lịch đã đến và chưa khám.');
    await expect(svc.hoanTacDen(13)).rejects.toThrow('Chỉ hoàn tác được lịch đã đến và chưa khám.');
    await expect(svc.hoanTacDen(14)).rejects.toThrow('Chỉ hoàn tác được lịch đã đến và chưa khám.');
    await expect(svc.hoanTacDen(15)).rejects.toThrow('Chỉ hoàn tác được lịch đã đến và chưa khám.');

    await svc.hoanTacDen(16);
    await expect(svc.hoanTacDen(16)).rejects.toThrow('Chỉ hoàn tác được lịch đã đến và chưa khám.');
    expect(danhSachLich.find((x) => x.id === 16)?.trangThai).toBe(TrangThaiLichHen.DA_DAT);

    const { svc: svcTranhChap } = taoMoiTruong({
      lichBanDau: [
        {
          id: 20, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:30:00',
          gioDen: '08:50:00', soThuTu: 1, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DEN,
        },
      ],
      truocKhiCapNhatTrongTx: (ds) => {
        ds[0].trangThai = TrangThaiLichHen.DA_KHAM;
      },
    });
    await expect(svcTranhChap.hoanTacDen(20)).rejects.toThrow(
      'Chỉ hoàn tác được lịch đã đến và chưa khám.',
    );
  });

  it('cancel-visit thành công cho cả đặt trước và vãng lai: giữ STT, mở lại chỗ khung giờ, không gửi thông báo, không tái sử dụng số', async () => {
    const { svc, lichHenSvc, khamBenhSvc, danhSachLich, thongBaoCalls } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:00:00',
      lichBanDau: [
        // Khung 10:00 đang có đủ 3 người (id 1, 2, 3)
        {
          id: 1, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '10:00:00',
          gioDen: '08:50:00', soThuTu: 1, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DEN,
        },
        {
          id: 2, benhNhanId: 104, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '10:00:00',
          gioDen: '08:55:00', soThuTu: 2, loaiDat: LoaiDat.VANG_LAI, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DEN,
        },
        {
          id: 3, benhNhanId: 101, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '10:00:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DAT,
        },
      ],
    });

    const r1 = await svc.huyLuot(1);
    expect(r1).toEqual({ id: 1, status: TrangThaiLichHen.DA_HUY, queueNo: 1 });
    const r2 = await svc.huyLuot(2);
    expect(r2).toEqual({ id: 2, status: TrangThaiLichHen.DA_HUY, queueNo: 2 });

    expect(danhSachLich[0]).toMatchObject({ trangThai: TrangThaiLichHen.DA_HUY, soThuTu: 1, gioDen: '08:50:00' });
    expect(danhSachLich[1]).toMatchObject({ trangThai: TrangThaiLichHen.DA_HUY, soThuTu: 2, gioDen: '08:55:00' });
    expect(thongBaoCalls).toHaveLength(0);

    expect(await khamBenhSvc.layHangCho(11)).toEqual([]);

    const datMoi = await lichHenSvc.datLich({ doctorId: 1, date: '2026-11-24', time: '10:00' }, 23);
    expect(datMoi.time).toBe('10:00');

    const r3 = await svc.xacNhanDen(3);
    expect(r3.queueNo).toBe(3);
  });

  it('cancel-visit bị từ chối: không tồn tại, ngày khác, DA_DAT, DANG_KHAM, DA_KHAM, DA_HUY, gọi 2 lần, hoặc đổi trạng thái song song', async () => {
    const { svc } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:00:00',
      lichBanDau: [
        {
          id: 11, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '09:00:00',
          gioDen: '08:50:00', soThuTu: 1, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DEN,
        },
        {
          id: 12, benhNhanId: 101, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:30:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DAT,
        },
        {
          id: 13, benhNhanId: 102, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:30:00',
          gioDen: '09:00:00', soThuTu: 2, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DANG_KHAM,
        },
        {
          id: 14, benhNhanId: 103, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '08:30:00',
          gioDen: '08:20:00', soThuTu: 3, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_KHAM,
        },
        {
          id: 15, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '10:00:00',
          gioDen: '09:00:00', soThuTu: 4, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: 'Hủy',
          trangThai: TrangThaiLichHen.DA_HUY,
        },
        {
          id: 16, benhNhanId: 104, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '10:30:00',
          gioDen: '09:00:00', soThuTu: 5, loaiDat: LoaiDat.VANG_LAI, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DEN,
        },
      ],
    });

    await expect(svc.huyLuot(999)).rejects.toThrow(NotFoundException);
    await expect(svc.huyLuot(11)).rejects.toThrow('Chỉ hủy được lượt khám của hôm nay.');
    await expect(svc.huyLuot(12)).rejects.toThrow('Chỉ hủy được lượt khám đã đến và chưa khám.');
    await expect(svc.huyLuot(13)).rejects.toThrow('Chỉ hủy được lượt khám đã đến và chưa khám.');
    await expect(svc.huyLuot(14)).rejects.toThrow('Chỉ hủy được lượt khám đã đến và chưa khám.');
    await expect(svc.huyLuot(15)).rejects.toThrow('Chỉ hủy được lượt khám đã đến và chưa khám.');

    await svc.huyLuot(16);
    await expect(svc.huyLuot(16)).rejects.toThrow('Chỉ hủy được lượt khám đã đến và chưa khám.');

    const { svc: svcTranhChap } = taoMoiTruong({
      lichBanDau: [
        {
          id: 21, benhNhanId: 104, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:30:00',
          gioDen: '08:50:00', soThuTu: 1, loaiDat: LoaiDat.VANG_LAI, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DEN,
        },
      ],
      truocKhiCapNhatTrongTx: (ds) => {
        ds[0].trangThai = TrangThaiLichHen.DANG_KHAM;
      },
    });
    await expect(svcTranhChap.huyLuot(21)).rejects.toThrow(
      'Chỉ hủy được lượt khám đã đến và chưa khám.',
    );
  });

  it('phân quyền: chỉ LE_TAN được gọi undo-arrival và cancel-visit, BENH_NHAN và BAC_SI bị 403', () => {
    const guard = new RolesGuard(new Reflector());
    for (const methodName of ['hoanTacDen', 'huyLuot'] as const) {
      const handler = Object.getOwnPropertyDescriptor(LeTanController.prototype, methodName)?.value;
      const taoContext = (role: string) =>
        ({
          getHandler: () => handler,
          getClass: () => LeTanController,
          switchToHttp: () => ({
            getRequest: () => ({ user: { id: 1, role } }),
          }),
        }) as any;

      expect(guard.canActivate(taoContext('LE_TAN'))).toBe(true);
      expect(() => guard.canActivate(taoContext('BENH_NHAN'))).toThrow(ForbiddenException);
      expect(() => guard.canActivate(taoContext('BAC_SI'))).toThrow(ForbiddenException);
    }
  });
});
