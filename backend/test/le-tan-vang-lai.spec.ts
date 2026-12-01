
import { describe, it, expect, vi } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { LeTanService } from '../src/le-tan/le-tan.service.js';
import { LichHen, LoaiDat, TrangThaiLichHen } from '../src/lich-hen/lich-hen.entity.js';
import { BacSi } from '../src/bac-si/bac-si.entity.js';
import { LichLamViec, TrangThaiCa } from '../src/lich-lam-viec/lich-lam-viec.entity.js';
import { BenhNhan, GioiTinh } from '../src/benh-nhan/benh-nhan.entity.js';
import { TaiKhoan, TrangThaiTaiKhoan } from '../src/tai-khoan/tai-khoan.entity.js';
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

interface CaBoNho {
  id: number;
  bacSiId: number;
  ngay: string;
  gioBatDau: string;
  gioKetThuc: string;
  thoiLuongPhut: number;
  trangThai: TrangThaiCa;
}

interface BenhNhanBoNho {
  id: number;
  taiKhoanId: number | null;
  hoTen: string;
  namSinh: number | null;
  gioiTinh: GioiTinh | null;
  soDienThoai: string;
  cccd: string | null;
}

interface TaiKhoanBoNho {
  id: number;
  hoTen: string;
  trangThai: TrangThaiTaiKhoan;
}

interface BacSiBoNho {
  id: number;
  taiKhoan: TaiKhoanBoNho;
  chuyenKhoa: { id: number; tenChuyenKhoa: string };
}

function taoMoiTruong(cauHinh: {
  gioGiaLap?: string;
  bacSiMap?: Record<number, BacSiBoNho>;
  taiKhoanBanDau?: TaiKhoanBoNho[];
  benhNhanBanDau?: BenhNhanBoNho[];
  caList?: CaBoNho[];
  lichBanDau?: LichBoNho[];
  giaLapTrungTaoBn?: boolean;
} = {}) {
  const mocGio = cauHinh.gioGiaLap ?? '2026-11-24T09:10:00';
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
  const danhSachTaiKhoan: TaiKhoanBoNho[] = cauHinh.taiKhoanBanDau
    ? cauHinh.taiKhoanBanDau.map((t) => ({ ...t }))
    : [
      { id: 21, hoTen: 'Nguyễn Văn An', trangThai: TrangThaiTaiKhoan.ACTIVE },
    ];
  const danhSachBenhNhan: BenhNhanBoNho[] = cauHinh.benhNhanBanDau
    ? cauHinh.benhNhanBanDau.map((b) => ({ ...b }))
    : [];
  const danhSachCa: CaBoNho[] = cauHinh.caList ? cauHinh.caList.map((c) => ({ ...c })) : [];
  const danhSachLich: LichBoNho[] = cauHinh.lichBanDau ? cauHinh.lichBanDau.map((l) => ({ ...l })) : [];

  let idBnTiep = danhSachBenhNhan.reduce((m, x) => Math.max(m, x.id), 0) + 1;
  let idLichTiep = danhSachLich.reduce((m, x) => Math.max(m, x.id), 0) + 1;
  let daNemTrungBn = false;
  const khoaCalls: Array<{ entity: unknown; options: unknown }> = [];

  const hangDoiKhoaBs = new Map<number, Promise<void>>();

  function ganQuanHeLich(lh: LichBoNho) {
    return {
      ...lh,
      bacSi: bacSiMap[lh.bacSiId],
      benhNhan: danhSachBenhNhan.find((b) => b.id === lh.benhNhanId),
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
        if (where.ngayKham !== undefined) {
          if (typeof where.ngayKham === 'string' && lh.ngayKham !== where.ngayKham) return false;
          if (where.ngayKham?._type === 'between') {
            const [tu, den] = where.ngayKham._value as [string, string];
            if (lh.ngayKham < tu || lh.ngayKham > den) return false;
          }
        }
        if (where.gioKham !== undefined && chuanHoaGio(lh.gioKham) !== chuanHoaGio(where.gioKham)) return false;
        if (where.soThuTu?._type === 'not' && where.soThuTu._value?._type === 'isNull') {
          if (lh.soThuTu === null) return false;
        }
        if (where.lyDoHuy?._type === 'like') {
          const pattern = String(where.lyDoHuy._value).replace(/%$/, '');
          if (!lh.lyDoHuy || !lh.lyDoHuy.startsWith(pattern)) return false;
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
      .map(ganQuanHeLich);
  }

  function locCa(where: Record<string, any>) {
    return danhSachCa
      .filter((ca) => {
        if (where.bacSiId !== undefined) {
          if (typeof where.bacSiId === 'number' && ca.bacSiId !== where.bacSiId) return false;
          if (where.bacSiId?._type === 'not' && ca.bacSiId === where.bacSiId._value) return false;
        }
        if (where.ngay !== undefined) {
          if (typeof where.ngay === 'string' && ca.ngay !== where.ngay) return false;
          if (where.ngay?._type === 'in' && !(where.ngay._value as string[]).includes(ca.ngay)) return false;
        }
        if (where.trangThai !== undefined && ca.trangThai !== where.trangThai) return false;
        return true;
      })
      .sort((a, b) => a.gioBatDau.localeCompare(b.gioBatDau) || a.id - b.id)
      .map((ca) => ({ ...ca, bacSi: bacSiMap[ca.bacSiId] }));
  }

  function locBenhNhan(where: Record<string, any> | Array<Record<string, any>>) {
    const dkList = Array.isArray(where) ? where : [where];
    return danhSachBenhNhan.filter((bn) =>
      dkList.some((w) => {
        if (w.id !== undefined) {
          if (typeof w.id === 'number' && bn.id !== w.id) return false;
          if (w.id?._type === 'not' && bn.id === w.id._value) return false;
        }
        if (w.hoTen !== undefined) {
          if (w.hoTen?._type === 'like') {
            const kw = String(w.hoTen._value).replace(/^%|%$/g, '').toLowerCase();
            if (!bn.hoTen.toLowerCase().includes(kw)) return false;
          } else if (bn.hoTen.toLowerCase() !== String(w.hoTen).toLowerCase()) {
            return false;
          }
        }
        if (w.soDienThoai !== undefined) {
          if (w.soDienThoai?._type === 'like') {
            const kw = String(w.soDienThoai._value).replace(/^%|%$/g, '');
            if (!bn.soDienThoai.includes(kw)) return false;
          } else if (bn.soDienThoai !== w.soDienThoai) {
            return false;
          }
        }
        return true;
      }),
    );
  }

  const repoLichHen = {
    find: vi.fn(async (opts: { where: Record<string, any> }) =>
      locLich(opts.where).sort((a, b) => a.ngayKham.localeCompare(b.ngayKham) || a.gioKham.localeCompare(b.gioKham) || a.id - b.id),
    ),
  };

  const repoBenhNhan = {
    findOneBy: vi.fn(async (where: Record<string, any>) => {
      const ds = locBenhNhan(where);
      return ds[0] ? { ...ds[0] } : null;
    }),
    findOneByOrFail: vi.fn(async (where: Record<string, any>) => {
      const ds = locBenhNhan(where);
      if (!ds[0]) throw new Error('EntityNotFound');
      return { ...ds[0] };
    }),
    find: vi.fn(async (opts: { where: any; take?: number }) =>
      locBenhNhan(opts.where).slice(0, opts.take ?? 20).map((b) => ({ ...b })),
    ),
    create: vi.fn((data: Partial<BenhNhanBoNho>) => ({ id: 0, ...data })),
    save: vi.fn(async (bn: BenhNhanBoNho) => {
      if (cauHinh.giaLapTrungTaoBn && !daNemTrungBn) {
        daNemTrungBn = true;
        // Mô phỏng người khác vừa chèn đúng hồ sơ này ngay trước khi ta lưu
        danhSachBenhNhan.push({ ...bn, id: idBnTiep++ });
        const err = new Error('Duplicate entry for key uq_bn_ten_sdt') as Error & { code: string; errno: number };
        err.code = 'ER_DUP_ENTRY';
        err.errno = 1062;
        throw err;
      }
      const moi = { ...bn, id: idBnTiep++ };
      danhSachBenhNhan.push(moi);
      return { ...moi };
    }),
  };

  const repoBacSi = {
    findOne: vi.fn(async (opts: { where: { id: number } }) => bacSiMap[opts.where.id] ?? null),
  };

  const repoCa = {
    find: vi.fn(async (opts: { where: Record<string, any> }) => locCa(opts.where)),
  };

  const dataSource = {
    transaction: vi.fn(async (cb: (em: unknown) => Promise<unknown>) => {
      const giaiPhongList: Array<() => void> = [];

      const em = {
        findOne: vi.fn(async (entity: unknown, opts: { where: Record<string, any>; order?: { soThuTu?: 'DESC' }; lock?: { mode: string } }) => {
          if (opts.lock?.mode) khoaCalls.push({ entity, options: opts });
          if (entity === BacSi) {
            if (opts.lock?.mode === 'pessimistic_write') {
              const truoc = hangDoiKhoaBs.get(opts.where.id) ?? Promise.resolve();
              let xong!: () => void;
              const hienTai = new Promise<void>((res) => {
                xong = res;
              });
              hangDoiKhoaBs.set(opts.where.id, truoc.then(() => hienTai));
              giaiPhongList.push(xong);
              await truoc;
            }
            return bacSiMap[opts.where.id] ?? null;
          }
          if (entity === BenhNhan) {
            const ds = locBenhNhan(opts.where);
            return ds[0] ? { ...ds[0] } : null;
          }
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
        create: vi.fn((_entity: unknown, data: Record<string, any>) => ({
          id: 0,
          gioDen: null,
          soThuTu: null,
          lyDoHuy: null,
          ...data,
        })),
        save: vi.fn(async (entity: unknown, duLieu: any) => {
          await Promise.resolve();
          if (entity === BenhNhan) {
            const idx = danhSachBenhNhan.findIndex((b) => b.id === duLieu.id);
            if (idx >= 0) danhSachBenhNhan[idx] = { ...duLieu };
            return { ...duLieu };
          }
          if (!duLieu.id) {
            const moi = { ...duLieu, id: idLichTiep++ };
            danhSachLich.push(moi);
            return { ...moi };
          }
          const idx = danhSachLich.findIndex((x) => x.id === duLieu.id);
          if (idx >= 0) danhSachLich[idx] = { ...duLieu };
          return { ...duLieu };
        }),
        update: vi.fn(async (entity: unknown, where: { id: number }, patch: Record<string, any>) => {
          if (entity === TaiKhoan) {
            const idx = danhSachTaiKhoan.findIndex((t) => t.id === where.id);
            if (idx >= 0) danhSachTaiKhoan[idx] = { ...danhSachTaiKhoan[idx], ...patch };
            return { affected: idx >= 0 ? 1 : 0 };
          }
          return { affected: 0 };
        }),
      };

      try {
        return await cb(em);
      } finally {
        for (const giaiPhong of giaiPhongList) giaiPhong();
      }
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

  return { svc, danhSachBenhNhan, danhSachLich, danhSachTaiKhoan, khoaCalls };
}

describe('LeTanService – Bước 5b', () => {
  it('vãng lai: khung đang diễn ra đủ 3 thì sang khung kế tiếp; hết chỗ hoặc không có ca -> 409 kèm suggestions và không tạo lịch', async () => {
    const { svc, danhSachLich } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:10:00',
      caList: [
        {
          id: 1, bacSiId: 1, ngay: '2026-11-24', gioBatDau: '09:00:00', gioKetThuc: '10:00:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
        },
        {
          id: 2, bacSiId: 2, ngay: '2026-11-24', gioBatDau: '09:00:00', gioKetThuc: '10:00:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
        },
      ],
      benhNhanBanDau: [
        { id: 1, taiKhoanId: 21, hoTen: 'BN 1', namSinh: 1990, gioiTinh: GioiTinh.NAM, soDienThoai: '0901111111', cccd: null },
        { id: 2, taiKhoanId: null, hoTen: 'BN 2', namSinh: 1991, gioiTinh: GioiTinh.NU, soDienThoai: '0902222222', cccd: null },
        { id: 3, taiKhoanId: null, hoTen: 'BN 3', namSinh: 1992, gioiTinh: GioiTinh.NAM, soDienThoai: '0903333333', cccd: null },
      ],
      lichBanDau: [
        {
          id: 1, benhNhanId: 1, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:00:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null, trangThai: TrangThaiLichHen.DA_DAT,
        },
        {
          id: 2, benhNhanId: 2, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:00:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null, trangThai: TrangThaiLichHen.DA_DAT,
        },
        {
          id: 3, benhNhanId: 3, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:00:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null, trangThai: TrangThaiLichHen.DA_DAT,
        },
      ],
    });

    const kq = await svc.dangKyVangLai({
      fullName: '  Nguyễn  Khách Mới ',
      phone: '0912 345 678',
      birthYear: 1995,
      gender: GioiTinh.NAM,
      doctorId: 1,
      reason: 'Đau bụng',
    });
    expect(kq).toMatchObject({
      queueNo: 1,
      time: '09:30',
      status: TrangThaiLichHen.DA_DEN,
      priorityTime: '09:30',
    });

    danhSachLich.push(
      {
        id: 10, benhNhanId: 1, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:30:00',
        gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null, trangThai: TrangThaiLichHen.DA_DAT,
      },
      {
        id: 11, benhNhanId: 2, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:30:00',
        gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null, trangThai: TrangThaiLichHen.DA_DAT,
      },
    );
    const soLichTruoc = danhSachLich.length;
    await expect(
      svc.dangKyVangLai({ fullName: 'Khách Hết Chỗ', phone: '0988777666', doctorId: 1 }),
    ).rejects.toMatchObject({
      status: 409,
      response: {
        message: 'Bác sĩ này hôm nay đã hết chỗ.',
        options: {
          otherDay: true,
          suggestions: [{ doctorId: 2, fullName: 'Võ Thanh Tùng', freeSpots: 6 }],
        },
      },
    });
    expect(danhSachLich).toHaveLength(soLichTruoc);

    const { svc: svcKhongCa, danhSachLich: lichKhongCa } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:10:00',
      caList: [
        {
          id: 2, bacSiId: 2, ngay: '2026-11-24', gioBatDau: '09:00:00', gioKetThuc: '10:00:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
        },
      ],
    });
    await expect(
      svcKhongCa.dangKyVangLai({ fullName: 'Khách Khác', phone: '0988777555', doctorId: 1 }),
    ).rejects.toThrow(ConflictException);
    expect(lichKhongCa).toHaveLength(0);
  });

  it('vãng lai: trùng tên + SĐT dùng lại hồ sơ; mẹ và con cùng số là 2 hồ sơ; ER_DUP_ENTRY đọc lại hồ sơ; SĐT sai 400', async () => {
    const { svc, danhSachBenhNhan } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:10:00',
      caList: [
        {
          id: 1, bacSiId: 1, ngay: '2026-11-24', gioBatDau: '09:00:00', gioKetThuc: '11:00:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
        },
        {
          id: 2, bacSiId: 2, ngay: '2026-11-24', gioBatDau: '09:00:00', gioKetThuc: '11:00:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
        },
      ],
      benhNhanBanDau: [
        { id: 5, taiKhoanId: null, hoTen: 'Trần Thị Mẹ', namSinh: 1988, gioiTinh: GioiTinh.NU, soDienThoai: '0909123456', cccd: null },
      ],
    });

    await expect(
      svc.dangKyVangLai({ fullName: 'Nguyễn Văn A', phone: '12345', doctorId: 1 }),
    ).rejects.toThrow(BadRequestException);

    const lanMe = await svc.dangKyVangLai({
      fullName: '  Trần  Thị  Mẹ ',
      phone: '0909 123 456',
      doctorId: 1,
    });
    expect(lanMe.patientId).toBe(5);
    expect(danhSachBenhNhan).toHaveLength(1);

    const lanCon = await svc.dangKyVangLai({
      fullName: 'Bé An',
      phone: '0909123456',
      doctorId: 2,
    });
    expect(lanCon.patientId).toBe(6);
    expect(danhSachBenhNhan).toHaveLength(2);

    const { svc: svcDup } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:10:00',
      giaLapTrungTaoBn: true,
      caList: [
        {
          id: 1, bacSiId: 1, ngay: '2026-11-24', gioBatDau: '09:00:00', gioKetThuc: '11:00:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
        },
      ],
    });
    const kqDup = await svcDup.dangKyVangLai({
      fullName: 'Khách Song Song',
      phone: '0911222333',
      doctorId: 1,
    });
    expect(kqDup.patientId).toBe(1);
  });

  it('vãng lai: đang có DA_DAT hôm nay với đúng bác sĩ thì chuyển DA_DEN & cấp số; khác bác sĩ -> 409', async () => {
    const { svc, danhSachLich } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:10:00',
      caList: [
        {
          id: 1, bacSiId: 1, ngay: '2026-11-24', gioBatDau: '09:00:00', gioKetThuc: '11:00:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
        },
      ],
      benhNhanBanDau: [
        { id: 10, taiKhoanId: 21, hoTen: 'Nguyễn Văn An', namSinh: 1995, gioiTinh: GioiTinh.NAM, soDienThoai: '0901111222', cccd: null },
      ],
      lichBanDau: [
        {
          id: 50, benhNhanId: 10, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:30:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null, trangThai: TrangThaiLichHen.DA_DAT,
        },
      ],
    });

    const kq = await svc.dangKyVangLai({
      fullName: 'Nguyễn Văn An',
      phone: '0901111222',
      doctorId: 1,
      reason: 'Đau họng',
    });
    expect(kq).toEqual({
      id: 50,
      patientId: 10,
      queueNo: 1,
      time: '09:30',
      status: TrangThaiLichHen.DA_DEN,
      priorityTime: '09:30',
    });
    expect(danhSachLich).toHaveLength(1);

    await expect(
      svc.dangKyVangLai({ fullName: 'Nguyễn Văn An', phone: '0901111222', doctorId: 2 }),
    ).rejects.toThrow('Bệnh nhân này đã có lịch khám hôm nay, hãy xem trong danh sách lịch hẹn.');
  });

  it('cấp số cho 2 người cùng lúc qua dangKyVangLai không trùng số thứ tự', async () => {
    const { svc } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:10:00',
      caList: [
        {
          id: 1, bacSiId: 1, ngay: '2026-11-24', gioBatDau: '09:00:00', gioKetThuc: '11:00:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
        },
      ],
      benhNhanBanDau: [
        { id: 1, taiKhoanId: null, hoTen: 'Người 1', namSinh: 1990, gioiTinh: GioiTinh.NAM, soDienThoai: '0901000001', cccd: null },
        { id: 2, taiKhoanId: null, hoTen: 'Người 2', namSinh: 1991, gioiTinh: GioiTinh.NU, soDienThoai: '0901000002', cccd: null },
      ],
    });

    const [r1, r2] = await Promise.all([
      svc.dangKyVangLai({ fullName: 'Người 1', phone: '0901000001', doctorId: 1 }),
      svc.dangKyVangLai({ fullName: 'Người 2', phone: '0901000002', doctorId: 1 }),
    ]);

    expect([r1.queueNo, r2.queueNo].sort((a, b) => (a ?? 0) - (b ?? 0))).toEqual([1, 2]);
  });

  it('patients: tìm theo tên/SĐT, PATCH trùng tên+SĐT -> 409, có tài khoản thì đồng bộ tai_khoan.ho_ten', async () => {
    const { svc, danhSachTaiKhoan } = taoMoiTruong({
      taiKhoanBanDau: [{ id: 21, hoTen: 'Nguyễn Văn An', trangThai: TrangThaiTaiKhoan.ACTIVE }],
      benhNhanBanDau: [
        { id: 1, taiKhoanId: 21, hoTen: 'Nguyễn Văn An', namSinh: 1995, gioiTinh: GioiTinh.NAM, soDienThoai: '0901111222', cccd: null },
        { id: 2, taiKhoanId: null, hoTen: 'Lê Thị Bình', namSinh: 1992, gioiTinh: GioiTinh.NU, soDienThoai: '0903333444', cccd: null },
      ],
    });

    await expect(svc.timBenhNhan('a')).rejects.toThrow(BadRequestException);
    const kqTim = await svc.timBenhNhan('090333');
    expect(kqTim).toHaveLength(1);
    expect(kqTim[0]).toMatchObject({ id: 2, fullName: 'Lê Thị Bình', hasAccount: false });

    await expect(
      svc.suaBenhNhan(1, { fullName: 'Lê Thị Bình', phone: '0903333444' }),
    ).rejects.toThrow('Đã có hồ sơ khác trùng họ tên và số điện thoại.');

    await expect(svc.suaBenhNhan(999, { fullName: 'Không Có' })).rejects.toThrow(NotFoundException);

    const sua = await svc.suaBenhNhan(1, { fullName: '  Nguyễn Văn   An Mới ' });
    expect(sua.fullName).toBe('Nguyễn Văn An Mới');
    expect(danhSachTaiKhoan[0].hoTen).toBe('Nguyễn Văn An Mới');
  });

  it('PATCH appointments: đổi bác sĩ khi còn chỗ thì được (giữ STT), hết chỗ -> 409, lịch DA_KHAM -> 400', async () => {
    const { svc, khoaCalls } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:10:00',
      caList: [
        {
          id: 1, bacSiId: 1, ngay: '2026-11-24', gioBatDau: '09:00:00', gioKetThuc: '11:00:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
        },
        {
          id: 2, bacSiId: 2, ngay: '2026-11-24', gioBatDau: '09:00:00', gioKetThuc: '11:00:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
        },
      ],
      benhNhanBanDau: [
        { id: 1, taiKhoanId: 21, hoTen: 'A', namSinh: 1990, gioiTinh: GioiTinh.NAM, soDienThoai: '0901000001', cccd: null },
        { id: 2, taiKhoanId: null, hoTen: 'B', namSinh: 1990, gioiTinh: GioiTinh.NAM, soDienThoai: '0901000002', cccd: null },
        { id: 3, taiKhoanId: null, hoTen: 'C', namSinh: 1990, gioiTinh: GioiTinh.NAM, soDienThoai: '0901000003', cccd: null },
        { id: 4, taiKhoanId: null, hoTen: 'D', namSinh: 1990, gioiTinh: GioiTinh.NAM, soDienThoai: '0901000004', cccd: null },
      ],
      lichBanDau: [
        {
          id: 10, benhNhanId: 1, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:30:00',
          gioDen: '09:05:00', soThuTu: 5, loaiDat: LoaiDat.ONLINE, lyDoKham: 'Cũ', lyDoHuy: null, trangThai: TrangThaiLichHen.DA_DEN,
        },
        {
          id: 11, benhNhanId: 2, bacSiId: 2, ngayKham: '2026-11-24', gioKham: '10:00:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null, trangThai: TrangThaiLichHen.DA_DAT,
        },
        {
          id: 12, benhNhanId: 3, bacSiId: 2, ngayKham: '2026-11-24', gioKham: '10:00:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null, trangThai: TrangThaiLichHen.DA_DAT,
        },
        {
          id: 13, benhNhanId: 4, bacSiId: 2, ngayKham: '2026-11-24', gioKham: '10:00:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null, trangThai: TrangThaiLichHen.DA_DAT,
        },
        {
          id: 20, benhNhanId: 1, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '10:00:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null, trangThai: TrangThaiLichHen.DA_DAT,
        },
        {
          id: 30, benhNhanId: 2, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:00:00',
          gioDen: '08:50:00', soThuTu: 1, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null, trangThai: TrangThaiLichHen.DA_KHAM,
        },
        {
          id: 40, benhNhanId: 3, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:00:00',
          gioDen: '08:55:00', soThuTu: 2, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null, trangThai: TrangThaiLichHen.DANG_KHAM,
        },
      ],
    });

    const kq = await svc.suaLichKham(10, { doctorId: 2, reason: 'Đổi theo yêu cầu' });
    expect(kq).toMatchObject({
      id: 10,
      doctorId: 2,
      queueNo: 5,
      reason: 'Đổi theo yêu cầu',
    });
    // Khóa bác sĩ mới (id 2) trước rồi mới khóa lịch #10
    expect(khoaCalls[0]).toEqual({ entity: BacSi, options: { where: { id: 2 }, lock: { mode: 'pessimistic_write' } } });
    expect(khoaCalls[1]).toEqual({ entity: LichHen, options: { where: { id: 10 }, lock: { mode: 'pessimistic_write' } } });

    await expect(svc.suaLichKham(20, { doctorId: 2 })).rejects.toThrow(
      'Bác sĩ này không còn chỗ ở khung giờ này.',
    );
    await expect(svc.suaLichKham(30, { reason: 'Sửa' })).rejects.toThrow(
      'Chỉ sửa được lượt khám chưa khám xong.',
    );
    await expect(svc.suaLichKham(40, { doctorId: 2, reason: 'Đổi' })).rejects.toThrow(
      'Bệnh nhân đang được khám, không đổi được.',
    );
  });

  it('leave-cancellations: chỉ trả lịch DA_HUY có lý do "Bác sĩ nghỉ...", phân biệt hasAccount và kèm suggestions', async () => {
    const { svc } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:10:00',
      caList: [
        // Bác sĩ 2 cùng chuyên khoa còn ca LAM ngày 25/11
        {
          id: 1, bacSiId: 2, ngay: '2026-11-25', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
        },
      ],
      benhNhanBanDau: [
        { id: 1, taiKhoanId: 21, hoTen: 'BN Có TK', namSinh: 1990, gioiTinh: GioiTinh.NAM, soDienThoai: '0901111111', cccd: null },
        { id: 2, taiKhoanId: null, hoTen: 'BN Vãng Lai', namSinh: 1985, gioiTinh: GioiTinh.NU, soDienThoai: '0902222222', cccd: null },
      ],
      lichBanDau: [
        {
          id: 1, benhNhanId: 1, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '09:30:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null,
          lyDoHuy: 'Bác sĩ nghỉ: Ốm đột xuất', trangThai: TrangThaiLichHen.DA_HUY,
        },
        {
          id: 2, benhNhanId: 2, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '10:00:00',
          gioDen: '09:50:00', soThuTu: 3, loaiDat: LoaiDat.VANG_LAI, lyDoKham: null,
          lyDoHuy: 'Bác sĩ nghỉ: Họp gấp', trangThai: TrangThaiLichHen.DA_HUY,
        },
        // Tự hủy -> không trả
        {
          id: 3, benhNhanId: 1, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '10:30:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null,
          lyDoHuy: 'Bệnh nhân tự hủy', trangThai: TrangThaiLichHen.DA_HUY,
        },
        // Ngoài khoảng mặc định (2026-11-24 + 8 ngày = 2026-12-02) -> không trả khi không truyền from/to
        {
          id: 4, benhNhanId: 2, bacSiId: 1, ngayKham: '2026-12-02', gioKham: '09:00:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.VANG_LAI, lyDoKham: null,
          lyDoHuy: 'Bác sĩ nghỉ: Bận', trangThai: TrangThaiLichHen.DA_HUY,
        },
      ],
    });

    const kq = await svc.layDanhSachHuyDoBacSiNghi();
    expect(kq).toHaveLength(2);
    expect(kq[0]).toMatchObject({
      appointmentId: 1,
      date: '2026-11-25',
      time: '09:30',
      hasAccount: true,
      walkIn: false,
      reason: 'Bác sĩ nghỉ: Ốm đột xuất',
      suggestions: [{ doctorId: 2, fullName: 'Võ Thanh Tùng' }],
    });
    expect(kq[1]).toMatchObject({
      appointmentId: 2,
      hasAccount: false,
      walkIn: true,
      queueNo: 3,
      reason: 'Bác sĩ nghỉ: Họp gấp',
    });

    // Khoảng ngày > 31 ngày -> 400
    await expect(svc.layDanhSachHuyDoBacSiNghi('2026-11-01', '2026-12-10')).rejects.toThrow(
      BadRequestException,
    );
  });
});
