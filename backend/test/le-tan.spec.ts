/**
 * Test Vitest cho LeTanService & LeTanController (Bước 5a).
 * Không cần MySQL – dùng mock repository lưu trong bộ nhớ và ConfigService giả cho GIO_GIA_LAP.
 */
import 'reflect-metadata';
import { describe, it, expect, vi } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { LeTanService } from '../src/le-tan/le-tan.service.js';
import { LeTanController } from '../src/le-tan/le-tan.controller.js';
import { LichHenService } from '../src/lich-hen/lich-hen.service.js';
import { RolesGuard } from '../src/auth/roles.guard.js';
import { LichHen, LoaiDat, TrangThaiLichHen } from '../src/lich-hen/lich-hen.entity.js';
import { BacSi } from '../src/bac-si/bac-si.entity.js';
import { LichLamViec, TrangThaiCa } from '../src/lich-lam-viec/lich-lam-viec.entity.js';
import { TrangThaiTaiKhoan } from '../src/tai-khoan/tai-khoan.entity.js';
import { ThoiGianService } from '../src/dung-chung/thoi-gian.service.js';
import { chuanHoaGio, sapXepHangDoi } from '../src/dung-chung/quy-tac-lich.js';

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

interface CaBoNho {
  id: number;
  bacSiId: number;
  ngay: string;
  gioBatDau: string;
  gioKetThuc: string;
  thoiLuongPhut: number;
  trangThai: TrangThaiCa;
}

interface BacSiBoNho {
  id: number;
  taiKhoan: { id: number; hoTen: string; trangThai: TrangThaiTaiKhoan };
  chuyenKhoa: { id: number; tenChuyenKhoa: string };
}

function taoMoiTruong(cauHinh: {
  gioGiaLap?: string;
  bacSiMap?: Record<number, BacSiBoNho>;
  benhNhanMap?: Record<number, { id: number; taiKhoanId: number | null; hoTen: string; soDienThoai: string }>;
  caList?: CaBoNho[];
  lichBanDau?: LichBoNho[];
  soLanLoiTrungStt?: number;
} = {}) {
  let mocGio = cauHinh.gioGiaLap ?? '2026-11-24T08:00:00';
  const config = { get: vi.fn(() => mocGio) } as unknown as ConfigService;
  const thoiGian = new ThoiGianService(config);

  const bacSiMap: Record<number, BacSiBoNho> = cauHinh.bacSiMap ?? {
    1: {
      id: 1,
      taiKhoan: { id: 11, hoTen: 'Nguyễn Minh Anh', trangThai: TrangThaiTaiKhoan.ACTIVE },
      chuyenKhoa: { id: 1, tenChuyenKhoa: 'Nội tổng quát' },
    },
    2: {
      id: 2,
      taiKhoan: { id: 12, hoTen: 'Võ Thanh Tùng', trangThai: TrangThaiTaiKhoan.ACTIVE },
      chuyenKhoa: { id: 1, tenChuyenKhoa: 'Nội tổng quát' },
    },
  };
  const benhNhanMap = cauHinh.benhNhanMap ?? {
    100: { id: 100, taiKhoanId: 21, hoTen: 'Nguyễn Văn A', soDienThoai: '0901111111' },
    101: { id: 101, taiKhoanId: 22, hoTen: 'Trần Văn B', soDienThoai: '0902222222' },
    102: { id: 102, taiKhoanId: 23, hoTen: 'Lê Thị C', soDienThoai: '0903333333' },
    103: { id: 103, taiKhoanId: 24, hoTen: 'Phạm Văn D', soDienThoai: '0904444444' },
  };

  const danhSachCa: CaBoNho[] = cauHinh.caList ? cauHinh.caList.map((c) => ({ ...c })) : [];
  const danhSachLich: LichBoNho[] = cauHinh.lichBanDau ? cauHinh.lichBanDau.map((l) => ({ ...l })) : [];
  let idLichTiep = danhSachLich.reduce((m, l) => Math.max(m, l.id), 0) + 1;
  let soLanNemLoiStt = cauHinh.soLanLoiTrungStt ?? 0;
  const khoaCalls: Array<{ entity: unknown; options: unknown }> = [];

  function ganQuanHeLich(lh: LichBoNho) {
    return {
      ...lh,
      bacSi: bacSiMap[lh.bacSiId],
      benhNhan: benhNhanMap[lh.benhNhanId],
    };
  }

  function ganQuanHeCa(ca: CaBoNho) {
    return {
      ...ca,
      bacSi: bacSiMap[ca.bacSiId],
    };
  }

  function locLich(where: Record<string, any>) {
    return danhSachLich
      .filter((lh) => {
        if (where.id !== undefined) {
          if (typeof where.id === 'number' && lh.id !== where.id) return false;
          if (where.id?._type === 'not' && lh.id === where.id._value) return false;
        }
        if (where.bacSiId !== undefined) {
          if (typeof where.bacSiId === 'number' && lh.bacSiId !== where.bacSiId) return false;
          if (where.bacSiId?._type === 'in' && !(where.bacSiId._value as number[]).includes(lh.bacSiId)) return false;
        }
        if (where.benhNhanId !== undefined && lh.benhNhanId !== where.benhNhanId) return false;
        if (where.ngayKham !== undefined && lh.ngayKham !== where.ngayKham) return false;
        if (where.gioKham !== undefined && chuanHoaGio(lh.gioKham) !== chuanHoaGio(where.gioKham)) return false;
        if (where.soThuTu?._type === 'not' && where.soThuTu._value?._type === 'isNull') {
          if (lh.soThuTu === null) return false;
        }
        if (where.trangThai !== undefined) {
          if (typeof where.trangThai === 'string' && lh.trangThai !== where.trangThai) return false;
          if (where.trangThai?._type === 'not' && where.trangThai._value?._type === 'in') {
            if ((where.trangThai._value._value as TrangThaiLichHen[]).includes(lh.trangThai)) return false;
          }
        }
        return true;
      })
      .map(ganQuanHeLich);
  }

  function locCa(where: Record<string, any>) {
    return danhSachCa
      .filter((ca) => {
        if (where.bacSiId !== undefined) {
          if (typeof where.bacSiId === 'number' && ca.bacSiId !== where.bacSiId) return false;
          if (where.bacSiId?._type === 'not' && ca.bacSiId === where.bacSiId._value) return false;
        }
        if (where.ngay !== undefined && ca.ngay !== where.ngay) return false;
        if (where.trangThai !== undefined && ca.trangThai !== where.trangThai) return false;
        return true;
      })
      .sort((a, b) => a.gioBatDau.localeCompare(b.gioBatDau) || a.id - b.id)
      .map(ganQuanHeCa);
  }

  const repoLichHen = {
    find: vi.fn(async (opts: { where: Record<string, any> }) =>
      locLich(opts.where).sort((a, b) => a.gioKham.localeCompare(b.gioKham) || a.id - b.id),
    ),
    findOneBy: vi.fn(async (where: { id: number }) => {
      const f = danhSachLich.find((x) => x.id === where.id);
      return f ? { ...f } : null;
    }),
    update: vi.fn(async (where: { id: number; trangThai: TrangThaiLichHen }, patch: Partial<LichBoNho>) => {
      const idx = danhSachLich.findIndex((x) => x.id === where.id && x.trangThai === where.trangThai);
      if (idx < 0) return { affected: 0 };
      danhSachLich[idx] = { ...danhSachLich[idx], ...patch };
      return { affected: 1 };
    }),
  };

  const repoBacSi = {
    findOne: vi.fn(async (opts: { where: { id: number } }) => bacSiMap[opts.where.id] ?? null),
  };

  const repoCa = {
    find: vi.fn(async (opts: { where: Record<string, any> }) => locCa(opts.where)),
  };

  const repoBenhNhan = {
    findOneBy: vi.fn(
      async (where: { taiKhoanId: number }) =>
        Object.values(benhNhanMap).find((bn) => bn.taiKhoanId === where.taiKhoanId) ?? null,
    ),
  };

  const dataSource = {
    transaction: vi.fn(async (cb: (em: unknown) => Promise<unknown>) => {
      const em = {
        findOne: vi.fn(async (entity: unknown, opts: { where: Record<string, any>; order?: { soThuTu?: 'DESC' }; lock?: { mode: string } }) => {
          if (opts.lock?.mode) khoaCalls.push({ entity, options: opts });
          if (entity === BacSi) return bacSiMap[opts.where.id] ?? null;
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
          if (entity === LichLamViec) return locCa(opts.where);
          if (entity === LichHen) return locLich(opts.where);
          return [];
        }),
        count: vi.fn(async (_entity: unknown, opts: { where: Record<string, any> }) => locLich(opts.where).length),
        create: vi.fn((_entity: unknown, data: Partial<LichBoNho>) => ({
          id: 0,
          gioDen: null,
          soThuTu: null,
          lyDoHuy: null,
          ...data,
        })),
        save: vi.fn(async (_entity: unknown, lh: LichBoNho) => {
          if (lh.soThuTu !== null && soLanNemLoiStt > 0) {
            soLanNemLoiStt--;
            const err = new Error('Duplicate entry for key uq_stt') as Error & { code: string; errno: number };
            err.code = 'ER_DUP_ENTRY';
            err.errno = 1062;
            throw err;
          }
          if (!lh.id) {
            const moi = { ...lh, id: idLichTiep++ };
            danhSachLich.push(moi);
            return moi;
          }
          const idx = danhSachLich.findIndex((x) => x.id === lh.id);
          if (idx >= 0) danhSachLich[idx] = { ...lh };
          return lh;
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

  return {
    svc,
    lichHenSvc,
    danhSachLich,
    khoaCalls,
    datGioGiaLap: (gioMoi: string) => {
      mocGio = gioMoi;
    },
  };
}

describe('LeTanService – Bước 5a', () => {
  it('today: chỉ trả lịch của hôm nay, có priorityTime đúng và lọc theo doctorId', async () => {
    const { svc } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:00:00',
      lichBanDau: [
        {
          id: 1, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:30:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: 'Ho', lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DAT,
        },
        {
          id: 2, benhNhanId: 101, bacSiId: 2, ngayKham: '2026-11-24', gioKham: '08:30:00',
          gioDen: '08:40:00', soThuTu: 1, loaiDat: LoaiDat.ONLINE, lyDoKham: 'Sốt', lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DEN,
        },
        // Ngày khác -> không trả
        {
          id: 3, benhNhanId: 102, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '08:00:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DAT,
        },
      ],
    });

    const tatCa = await svc.layDanhSachHomNay();
    expect(tatCa).toHaveLength(2);
    expect(tatCa[0]).toMatchObject({
      id: 2, doctorId: 2, time: '08:30', arrivedAt: '08:40', queueNo: 1, priorityTime: '08:40',
    });
    expect(tatCa[1]).toMatchObject({
      id: 1, doctorId: 1, time: '09:30', arrivedAt: null, queueNo: null, priorityTime: null,
    });

    const theoBs1 = await svc.layDanhSachHomNay(1);
    expect(theoBs1.map((x) => x.id)).toEqual([1]);
  });

  it('arrive: đến sớm vẫn cấp số (1, 2, 3), qua hôm sau bắt đầu lại từ 1, khóa BacSi trước LichHen', async () => {
    const { svc, khoaCalls, datGioGiaLap } = taoMoiTruong({
      gioGiaLap: '2026-11-24T08:00:00',
      lichBanDau: [
        {
          id: 1, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:30:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DAT,
        },
        {
          id: 2, benhNhanId: 101, bacSiId: 2, ngayKham: '2026-11-24', gioKham: '08:30:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DAT,
        },
        {
          id: 3, benhNhanId: 102, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '08:30:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DAT,
        },
        // Lịch ngày hôm sau
        {
          id: 4, benhNhanId: 103, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '08:00:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DAT,
        },
      ],
    });

    // Đến sớm lúc 08:00 cho lịch 09:30 -> vẫn cấp số 1 ngay, priorityTime = 09:30
    const r1 = await svc.xacNhanDen(1);
    expect(r1).toEqual({
      id: 1, queueNo: 1, status: TrangThaiLichHen.DA_DEN,
      time: '09:30', arrivedAt: '08:00', priorityTime: '09:30',
    });
    expect(khoaCalls[0].entity).toBe(BacSi);
    expect(khoaCalls[1].entity).toBe(LichHen);

    // Khác bác sĩ vẫn đánh số chung cả phòng khám: 2
    const r2 = await svc.xacNhanDen(2);
    expect(r2.queueNo).toBe(2);

    // Đến trễ 10 phút (hẹn 08:30, đến 08:40) -> số 3 > số 2 (người đến đúng giờ)
    datGioGiaLap('2026-11-24T08:40:00');
    const r3 = await svc.xacNhanDen(3);
    expect(r3).toMatchObject({ queueNo: 3, arrivedAt: '08:40', priorityTime: '08:40' });

    // Bấm lần hai bị 400
    await expect(svc.xacNhanDen(3)).rejects.toThrow(BadRequestException);

    // Lịch ngày hôm sau (25/11) khi đang là 24/11 bị 400
    await expect(svc.xacNhanDen(4)).rejects.toThrow('Chỉ xác nhận được lịch của hôm nay.');

    // Sang ngày 25/11 -> số thứ tự bắt đầu lại từ 1
    datGioGiaLap('2026-11-25T07:50:00');
    const r4 = await svc.xacNhanDen(4);
    expect(r4.queueNo).toBe(1);
  });

  it('arrive: trễ 31 phút bị 409 DEN_TRE và lịch không đổi; ví dụ 4 người A, B, C, D gọi theo thứ tự B, D, C, A', async () => {
    const { svc, danhSachLich, datGioGiaLap } = taoMoiTruong({
      gioGiaLap: '2026-11-24T08:00:00',
      lichBanDau: [
        {
          id: 1, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:30:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DAT,
        },
        {
          id: 2, benhNhanId: 101, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '08:30:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DAT,
        },
        {
          id: 3, benhNhanId: 102, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '08:30:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DAT,
        },
        {
          id: 4, benhNhanId: 103, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:00:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DAT,
        },
        // Lịch hẹn 08:00 để test trễ 31 phút (lúc 08:31)
        {
          id: 5, benhNhanId: 103, bacSiId: 2, ngayKham: '2026-11-24', gioKham: '08:00:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DAT,
        },
      ],
    });

    // A: hẹn 09:30, đến 08:00 -> stt 1, priorityTime 09:30
    const a = await svc.xacNhanDen(1);
    expect(a.priorityTime).toBe('09:30');

    // B: hẹn 08:30, đến 08:20 -> stt 2, priorityTime 08:30
    datGioGiaLap('2026-11-24T08:20:00');
    const b = await svc.xacNhanDen(2);
    expect(b.priorityTime).toBe('08:30');

    // Trễ 31 phút (hẹn 08:00, đến 08:31) -> 409 DEN_TRE, lịch không đổi
    datGioGiaLap('2026-11-24T08:31:00');
    await expect(svc.xacNhanDen(5)).rejects.toMatchObject({
      status: 409,
      response: {
        message: 'Bệnh nhân đến trễ hơn 30 phút so với giờ hẹn. Hãy dời lịch hoặc báo không đến.',
        code: 'DEN_TRE',
      },
    });
    expect(danhSachLich.find((x) => x.id === 5)?.trangThai).toBe(TrangThaiLichHen.DA_DAT);

    // D: hẹn 09:00, đến 08:50 -> stt 3, priorityTime 09:00
    datGioGiaLap('2026-11-24T08:50:00');
    const d = await svc.xacNhanDen(4);
    expect(d.priorityTime).toBe('09:00');

    // C: hẹn 08:30, đến 09:10 (wait: 08:30 -> 09:10 là 40 phút nên trong thực tế trễ 40p; dùng luôn arrive ở 09:00? Không, test riêng C bằng lịch đã đến để ghép ví dụ 4 người)
    const dsHomNay = [
      { ten: 'A', gioKham: a.time, gioDen: a.arrivedAt, soThuTu: a.queueNo! },
      { ten: 'B', gioKham: b.time, gioDen: b.arrivedAt, soThuTu: b.queueNo! },
      { ten: 'C', gioKham: '08:30', gioDen: '09:10', soThuTu: 4 },
      { ten: 'D', gioKham: d.time, gioDen: d.arrivedAt, soThuTu: d.queueNo! },
    ];
    expect(sapXepHangDoi(dsHomNay).map((x) => x.ten)).toEqual(['B', 'D', 'C', 'A']);
  });

  it('arrive: thử lại tối đa 3 lần khi trùng uq_stt, quá 3 lần trả 409', async () => {
    const { svc: svcThanhCong } = taoMoiTruong({
      gioGiaLap: '2026-11-24T08:00:00',
      soLanLoiTrungStt: 2, // lỗi 2 lần đầu, lần 3 thành công
      lichBanDau: [
        {
          id: 1, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '08:30:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DAT,
        },
      ],
    });
    const ok = await svcThanhCong.xacNhanDen(1);
    expect(ok.queueNo).toBe(1);

    const { svc: svcThatBai } = taoMoiTruong({
      gioGiaLap: '2026-11-24T08:00:00',
      soLanLoiTrungStt: 3, // cả 3 lần đều lỗi
      lichBanDau: [
        {
          id: 1, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '08:30:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DAT,
        },
      ],
    });
    await expect(svcThatBai.xacNhanDen(1)).rejects.toThrow('Hệ thống đang bận, vui lòng thử lại.');
  });

  it('move-late: giữ nguyên bác sĩ, nhả chỗ khung cũ, khung đang diễn ra đủ 3 thì sang khung kế tiếp; hết chỗ trả 409 kèm suggestions', async () => {
    const { svc, danhSachLich } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:10:00',
      caList: [
        {
          id: 1, bacSiId: 1, ngay: '2026-11-24', gioBatDau: '08:00:00', gioKetThuc: '10:30:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
        },
        // Bác sĩ 2 cùng chuyên khoa còn chỗ lúc 09:30 và 10:00 (tổng 6 chỗ)
        {
          id: 2, bacSiId: 2, ngay: '2026-11-24', gioBatDau: '09:30:00', gioKetThuc: '10:30:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
        },
      ],
      lichBanDau: [
        // Lịch #10 hẹn 08:00 (đã trễ 70 phút) của bác sĩ 1
        {
          id: 10, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '08:00:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DAT,
        },
        // Khung 09:00 (đang diễn ra lúc 09:10) của bác sĩ 1 đã đủ 3 người
        {
          id: 11, benhNhanId: 101, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:00:00',
          gioDen: '08:55:00', soThuTu: 1, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DEN,
        },
        {
          id: 12, benhNhanId: 102, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:00:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DAT,
        },
        {
          id: 13, benhNhanId: 103, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:00:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DAT,
        },
        // Lịch #14 chưa trễ quá 30 phút (hẹn 09:00, đang 09:10)
        {
          id: 14, benhNhanId: 103, bacSiId: 2, ngayKham: '2026-11-24', gioKham: '09:00:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DAT,
        },
      ],
    });

    // Chưa trễ quá 30 phút -> 400
    await expect(svc.doiLichTre(14)).rejects.toThrow('Bệnh nhân chưa trễ quá 30 phút, hãy bấm "đã đến".');

    // Dời lịch #10: khung 09:00 đủ 3 -> sang 09:30, vẫn bác sĩ 1, không tạo thêm lịch mới
    const kq = await svc.doiLichTre(10);
    expect(kq).toEqual({
      id: 10,
      doctorId: 1,
      time: '09:30',
      queueNo: 2,
      status: TrangThaiLichHen.DA_DEN,
      priorityTime: '09:30',
    });
    expect(danhSachLich).toHaveLength(5);
    expect(danhSachLich.filter((x) => x.bacSiId === 1 && chuanHoaGio(x.gioKham) === '08:00')).toHaveLength(0);

    // Làm đầy 09:30 và 10:00 của bác sĩ 1, thêm lịch #20 trễ ở bác sĩ 1 -> hết chỗ -> 409 kèm suggestions (bác sĩ 2)
    danhSachLich.push(
      {
        id: 15, benhNhanId: 101, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:30:00',
        gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        trangThai: TrangThaiLichHen.DA_DAT,
      },
      {
        id: 16, benhNhanId: 102, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:30:00',
        gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        trangThai: TrangThaiLichHen.DA_DAT,
      },
      {
        id: 17, benhNhanId: 101, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '10:00:00',
        gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        trangThai: TrangThaiLichHen.DA_DAT,
      },
      {
        id: 18, benhNhanId: 102, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '10:00:00',
        gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        trangThai: TrangThaiLichHen.DA_DAT,
      },
      {
        id: 19, benhNhanId: 103, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '10:00:00',
        gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        trangThai: TrangThaiLichHen.DA_DAT,
      },
      {
        id: 20, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '08:00:00',
        gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        trangThai: TrangThaiLichHen.DA_DAT,
      },
    );

    await expect(svc.doiLichTre(20)).rejects.toMatchObject({
      status: 409,
      response: {
        message: 'Bác sĩ này hôm nay đã hết chỗ.',
        options: {
          otherDay: true,
          suggestions: [{ doctorId: 2, fullName: 'Võ Thanh Tùng', freeSpots: 6 }],
        },
      },
    });
    // Không tự đổi sang bác sĩ khác
    expect(danhSachLich.find((x) => x.id === 20)?.bacSiId).toBe(1);
    expect(danhSachLich.find((x) => x.id === 20)?.trangThai).toBe(TrangThaiLichHen.DA_DAT);
  });

  it('no-show: chưa đủ 30 phút bị 400; đủ 30 phút -> KHONG_DEN và nhả chỗ cho người khác đặt; bấm lần hai bị 400', async () => {
    const { svc, lichHenSvc, datGioGiaLap } = taoMoiTruong({
      gioGiaLap: '2026-11-24T08:29:00',
      caList: [
        {
          id: 1, bacSiId: 1, ngay: '2026-11-24', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
        },
      ],
      lichBanDau: [
        // 08:00 có 3 người (2 DA_DAT + #3 sắp bị báo không đến)
        {
          id: 1, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '08:00:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DAT,
        },
        {
          id: 2, benhNhanId: 101, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '08:00:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DAT,
        },
        {
          id: 3, benhNhanId: 102, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '08:00:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DAT,
        },
        // Khung 10:00 đã có 2 người + 1 người (id 4) sắp báo không đến lúc >= 30p -> nhả chỗ
        {
          id: 4, benhNhanId: 102, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '10:00:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DAT,
        },
        {
          id: 5, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '10:00:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DAT,
        },
        {
          id: 6, benhNhanId: 101, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '10:00:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DAT,
        },
      ],
    });

    // 08:29 mới trễ 29 phút -> 400
    await expect(svc.baoKhongDen(3)).rejects.toThrow(
      'Chưa quá 30 phút so với giờ hẹn, chưa thể báo không đến.',
    );

    // 08:30 (đúng 30 phút) -> KHONG_DEN
    datGioGiaLap('2026-11-24T08:30:00');
    const r = await svc.baoKhongDen(3);
    expect(r).toEqual({ id: 3, status: TrangThaiLichHen.KHONG_DEN });

    // Bấm lần hai bị 400
    await expect(svc.baoKhongDen(3)).rejects.toThrow('Lịch hẹn này không ở trạng thái "Đã đặt".');

    // Khung 10:00 khi sang 10:30 báo #4 không đến -> còn 2 người; giả lập 09:00 bệnh nhân #103 đặt khung 10:00 được
    datGioGiaLap('2026-11-24T10:30:00');
    await svc.baoKhongDen(4);
    datGioGiaLap('2026-11-24T09:00:00');
    const datMoi = await lichHenSvc.datLich({ doctorId: 1, date: '2026-11-24', time: '10:00' }, 24);
    expect(datMoi.time).toBe('10:00');
  });

  it('reissue-number: đẩy bệnh nhân xuống cuối hàng với số lớn nhất ngày; lịch không phải DA_DEN bị 400', async () => {
    const { svc } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:20:00',
      lichBanDau: [
        {
          id: 1, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '08:30:00',
          gioDen: '08:25:00', soThuTu: 1, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DEN,
        },
        {
          id: 2, benhNhanId: 101, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:00:00',
          gioDen: '08:55:00', soThuTu: 2, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DEN,
        },
        {
          id: 3, benhNhanId: 102, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:30:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
          trangThai: TrangThaiLichHen.DA_DAT,
        },
      ],
    });

    const kq = await svc.capSoMoi(1);
    expect(kq).toEqual({
      id: 1,
      queueNo: 3,
      arrivedAt: '09:20',
      priorityTime: '09:20',
    });

    // Sau cấp số mới, #2 (priorityTime 09:00) được gọi trước #1 (priorityTime 09:20)
    const hangDoi = sapXepHangDoi([
      { id: 1, gioKham: '08:30', gioDen: kq.arrivedAt, soThuTu: kq.queueNo },
      { id: 2, gioKham: '09:00', gioDen: '08:55', soThuTu: 2 },
    ]);
    expect(hangDoi.map((x) => x.id)).toEqual([2, 1]);

    // Lịch không phải DA_DEN bị 400
    await expect(svc.capSoMoi(3)).rejects.toThrow(
      'Chỉ cấp số mới cho bệnh nhân đã đến và đang chờ.',
    );
  });

  it('phân quyền: tài khoản không phải LE_TAN gọi endpoint bị 403', () => {
    const guard = new RolesGuard(new Reflector());
    const handler = Object.getOwnPropertyDescriptor(LeTanController.prototype, 'layDanhSachHomNay')?.value;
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
  });
});
