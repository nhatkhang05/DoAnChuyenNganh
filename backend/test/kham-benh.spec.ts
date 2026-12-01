/**
 * Test Vitest cho KhamBenhService & KhamBenhController (Bước 6a).
 * Không cần MySQL – dùng mock repository trong bộ nhớ và transaction rollback thực sự khi có lỗi.
 */
import 'reflect-metadata';
import { describe, it, expect, vi } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { KhamBenhService } from '../src/kham-benh/kham-benh.service.js';
import { KhamBenhController } from '../src/kham-benh/kham-benh.controller.js';
import { RolesGuard } from '../src/auth/roles.guard.js';
import { LichHen, LoaiDat, TrangThaiLichHen } from '../src/lich-hen/lich-hen.entity.js';
import { BacSi } from '../src/bac-si/bac-si.entity.js';
import { PhieuKham } from '../src/phieu-kham/phieu-kham.entity.js';
import { DonThuoc, TrangThaiDonThuoc } from '../src/don-thuoc/don-thuoc.entity.js';
import { ChiTietDonThuoc } from '../src/chi-tiet-don-thuoc/chi-tiet-don-thuoc.entity.js';
import { HinhThucThanhToan, HoaDon, TrangThaiHoaDon } from '../src/hoa-don/hoa-don.entity.js';
import { Thuoc } from '../src/thuoc/thuoc.entity.js';
import { GioiTinh } from '../src/benh-nhan/benh-nhan.entity.js';
import { ThoiGianService } from '../src/dung-chung/thoi-gian.service.js';

interface BacSiBoNho {
  id: number;
  taiKhoanId: number;
  giaKham: number;
  taiKhoan: { id: number; hoTen: string };
  chuyenKhoa: { id: number; tenChuyenKhoa: string };
}

interface BenhNhanBoNho {
  id: number;
  hoTen: string;
  soDienThoai: string;
  namSinh: number | null;
  gioiTinh: GioiTinh | null;
}

interface ThuocBoNho {
  id: number;
  tenThuoc: string;
  donVi: string;
  gia: number;
  conBan: boolean;
}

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
  trangThai: TrangThaiLichHen;
}

interface PhieuKhamBoNho {
  id: number;
  lichHenId: number;
  trieuChung: string | null;
  chanDoan: string | null;
  ketQuaKham: string | null;
  ngayTaiKham: string | null;
}

interface DonThuocBoNho {
  id: number;
  phieuKhamId: number;
  tongTienThuoc: number;
  trangThai: TrangThaiDonThuoc;
  duocSiId: number | null;
  ngayTinhTien: Date | null;
  ngayGiao: Date | null;
}

interface ChiTietBoNho {
  id: number;
  donThuocId: number;
  thuocId: number;
  soLuong: number;
  cachDung: string | null;
  donGia: number;
}

interface HoaDonBoNho {
  id: number;
  phieuKhamId: number;
  tienKham: number;
  tienThuoc: number;
  tongTien: number;
  hinhThucThanhToan: HinhThucThanhToan;
  trangThai: TrangThaiHoaDon;
  ngayThanhToan: Date | null;
  thuNganId: number | null;
}

function taoMoiTruong(cauHinh: {
  gioGiaLap?: string;
  bacSiList?: BacSiBoNho[];
  benhNhanList?: BenhNhanBoNho[];
  thuocList?: ThuocBoNho[];
  lichBanDau?: LichBoNho[];
  phieuBanDau?: PhieuKhamBoNho[];
  donBanDau?: DonThuocBoNho[];
  chiTietBanDau?: ChiTietBoNho[];
  hoaDonBanDau?: HoaDonBoNho[];
  loiKhiLuuHoaDon?: boolean;
  giaLapTrungPkDb?: boolean;
} = {}) {
  let mocGio = cauHinh.gioGiaLap ?? '2026-11-24T09:15:00';
  const config = { get: vi.fn(() => mocGio) } as unknown as ConfigService;
  const thoiGian = new ThoiGianService(config);

  const danhSachBacSi: BacSiBoNho[] = cauHinh.bacSiList
    ? cauHinh.bacSiList.map((b) => ({ ...b }))
    : [
      {
        id: 1,
        taiKhoanId: 11,
        giaKham: 50000,
        taiKhoan: { id: 11, hoTen: 'Nguyễn Minh Anh' },
        chuyenKhoa: { id: 1, tenChuyenKhoa: 'Nội tổng quát' },
      },
      {
        id: 2,
        taiKhoanId: 12,
        giaKham: 70000,
        taiKhoan: { id: 12, hoTen: 'Võ Thanh Tùng' },
        chuyenKhoa: { id: 1, tenChuyenKhoa: 'Nội tổng quát' },
      },
    ];
  const danhSachBenhNhan: BenhNhanBoNho[] = cauHinh.benhNhanList
    ? cauHinh.benhNhanList.map((b) => ({ ...b }))
    : [
      { id: 100, hoTen: 'Nguyễn Văn A', soDienThoai: '0901111111', namSinh: 1995, gioiTinh: GioiTinh.NAM },
      { id: 101, hoTen: 'Trần Văn B', soDienThoai: '0902222222', namSinh: 1990, gioiTinh: GioiTinh.NAM },
      { id: 102, hoTen: 'Lê Thị C', soDienThoai: '0903333333', namSinh: 1992, gioiTinh: GioiTinh.NU },
      { id: 103, hoTen: 'Phạm Văn D', soDienThoai: '0904444444', namSinh: 1988, gioiTinh: GioiTinh.NAM },
    ];
  const danhSachThuoc: ThuocBoNho[] = cauHinh.thuocList
    ? cauHinh.thuocList.map((t) => ({ ...t }))
    : [
      { id: 1, tenThuoc: 'Paracetamol 500mg', donVi: 'viên', gia: 1000, conBan: true },
      { id: 2, tenThuoc: 'Amoxicillin 500mg', donVi: 'viên', gia: 3000, conBan: true },
      { id: 3, tenThuoc: 'Thuốc cũ ngưng bán', donVi: 'hộp', gia: 5000, conBan: false },
    ];

  let danhSachLich: LichBoNho[] = cauHinh.lichBanDau ? cauHinh.lichBanDau.map((l) => ({ ...l })) : [];
  let danhSachPhieu: PhieuKhamBoNho[] = cauHinh.phieuBanDau ? cauHinh.phieuBanDau.map((p) => ({ ...p })) : [];
  let danhSachDon: DonThuocBoNho[] = cauHinh.donBanDau ? cauHinh.donBanDau.map((d) => ({ ...d })) : [];
  let danhSachChiTiet: ChiTietBoNho[] = cauHinh.chiTietBanDau ? cauHinh.chiTietBanDau.map((c) => ({ ...c })) : [];
  let danhSachHoaDon: HoaDonBoNho[] = cauHinh.hoaDonBanDau ? cauHinh.hoaDonBanDau.map((h) => ({ ...h })) : [];

  let idPhieuTiep = danhSachPhieu.reduce((m, x) => Math.max(m, x.id), 0) + 1;
  let idDonTiep = danhSachDon.reduce((m, x) => Math.max(m, x.id), 0) + 1;
  let idCtTiep = danhSachChiTiet.reduce((m, x) => Math.max(m, x.id), 0) + 1;
  let idHdTiep = danhSachHoaDon.reduce((m, x) => Math.max(m, x.id), 0) + 1;
  const khoaCalls: Array<{ entity: unknown; options: unknown }> = [];

  function ganQuanHeLich(
    lh: LichBoNho,
    phieuSrc = danhSachPhieu,
    donSrc = danhSachDon,
    ctSrc = danhSachChiTiet,
  ) {
    const pk = phieuSrc.find((p) => p.lichHenId === lh.id) ?? null;
    const dt = pk ? (donSrc.find((d) => d.phieuKhamId === pk.id) ?? null) : null;
    const danhSachChiTietCuaDon = dt
      ? ctSrc
        .filter((c) => c.donThuocId === dt.id)
        .map((c) => ({ ...c, thuoc: danhSachThuoc.find((t) => t.id === c.thuocId) }))
      : [];

    return {
      ...lh,
      bacSi: danhSachBacSi.find((b) => b.id === lh.bacSiId),
      benhNhan: danhSachBenhNhan.find((bn) => bn.id === lh.benhNhanId),
      phieuKham: pk
        ? {
          ...pk,
          donThuoc: dt ? { ...dt, danhSachChiTiet: danhSachChiTietCuaDon } : null,
        }
        : null,
    };
  }

  function locLich(where: Record<string, any>) {
    return danhSachLich
      .filter((lh) => {
        if (where.bacSiId !== undefined && lh.bacSiId !== where.bacSiId) return false;
        if (where.trangThai !== undefined) {
          if (typeof where.trangThai === 'string' && lh.trangThai !== where.trangThai) return false;
          if (where.trangThai?._type === 'in' && !(where.trangThai._value as TrangThaiLichHen[]).includes(lh.trangThai)) {
            return false;
          }
        }
        if (where.benhNhanId?._type === 'in' && !(where.benhNhanId._value as number[]).includes(lh.benhNhanId)) {
          return false;
        }
        if (where.ngayKham !== undefined) {
          if (typeof where.ngayKham === 'string' && lh.ngayKham !== where.ngayKham) return false;
          if (where.ngayKham?._type === 'lessThan' && !(lh.ngayKham < where.ngayKham._value)) return false;
        }
        return true;
      })
      .map((lh) => ganQuanHeLich(lh));
  }

  const repoLichHen = {
    find: vi.fn(async (opts: { where: Record<string, any>; order?: Record<string, 'ASC' | 'DESC'> }) => {
      const ds = locLich(opts.where);
      if (opts.order?.ngayKham === 'DESC') {
        ds.sort(
          (a, b) =>
            b.ngayKham.localeCompare(a.ngayKham) ||
            b.gioKham.localeCompare(a.gioKham) ||
            b.id - a.id,
        );
      } else if (opts.order?.soThuTu === 'ASC') {
        ds.sort((a, b) => (a.soThuTu ?? 0) - (b.soThuTu ?? 0) || a.id - b.id);
      }
      return ds;
    }),
  };

  const repoBacSi = {
    findOne: vi.fn(async (opts: { where: { taiKhoan?: { id: number } } }) => {
      const tkId = opts.where.taiKhoan?.id;
      const bs = danhSachBacSi.find((b) => b.taiKhoanId === tkId);
      return bs ? { ...bs } : null;
    }),
  };

  const repoThuoc = {
    find: vi.fn(async (opts: { where: { conBan?: boolean } }) =>
      danhSachThuoc
        .filter((t) => opts.where.conBan === undefined || t.conBan === opts.where.conBan)
        .sort((a, b) => a.tenThuoc.localeCompare(b.tenThuoc) || a.id - b.id)
        .map((t) => ({ ...t })),
    ),
  };

  const dataSource = {
    transaction: vi.fn(async (cb: (em: unknown) => Promise<unknown>) => {
      // Snapshot để rollback toàn bộ nếu lỗi xảy ra giữa chừng
      const snapLich = danhSachLich.map((x) => ({ ...x }));
      const snapPhieu = danhSachPhieu.map((x) => ({ ...x }));
      const snapDon = danhSachDon.map((x) => ({ ...x }));
      const snapCt = danhSachChiTiet.map((x) => ({ ...x }));
      const snapHd = danhSachHoaDon.map((x) => ({ ...x }));

      const em = {
        findOne: vi.fn(async (entity: unknown, opts: { where: { id?: number; lichHenId?: number }; lock?: { mode: string } }) => {
          if (opts.lock?.mode) khoaCalls.push({ entity, options: opts });
          if (entity === BacSi) {
            const bs = danhSachBacSi.find((b) => b.id === opts.where.id);
            return bs ? { ...bs } : null;
          }
          if (entity === LichHen) {
            const lh = danhSachLich.find((x) => x.id === opts.where.id);
            return lh ? { ...lh } : null;
          }
          if (entity === PhieuKham) {
            const pk = danhSachPhieu.find((x) => x.lichHenId === opts.where.lichHenId);
            return pk ? { ...pk } : null;
          }
          return null;
        }),
        find: vi.fn(async (entity: unknown, opts: { where: Record<string, any> }) => {
          if (entity === Thuoc) {
            const ids = opts.where.id?._value ?? [];
            return danhSachThuoc.filter((t) => ids.includes(t.id)).map((t) => ({ ...t }));
          }
          if (entity === LichHen) {
            return locLich(opts.where);
          }
          return [];
        }),
        update: vi.fn(async (entity: unknown, where: { id: number; trangThai?: TrangThaiLichHen }, patch: Partial<LichBoNho>) => {
          if (entity !== LichHen) return { affected: 0 };
          const idx = danhSachLich.findIndex(
            (x) => x.id === where.id && (where.trangThai === undefined || x.trangThai === where.trangThai),
          );
          if (idx < 0) return { affected: 0 };
          danhSachLich[idx] = { ...danhSachLich[idx], ...patch };
          return { affected: 1 };
        }),
        create: vi.fn((_entity: unknown, data: Record<string, any>) => ({ id: 0, ...data })),
        save: vi.fn(async (entity: unknown, duLieu: any) => {
          if (entity === PhieuKham) {
            if (cauHinh.giaLapTrungPkDb) {
              const err = new Error('Duplicate entry') as Error & { code: string; errno: number };
              err.code = 'ER_DUP_ENTRY';
              err.errno = 1062;
              throw err;
            }
            if (!duLieu.id) {
              const moi = { ...duLieu, id: idPhieuTiep++ };
              danhSachPhieu.push(moi);
              return { ...moi };
            }
            const idx = danhSachPhieu.findIndex((p) => p.id === duLieu.id);
            if (idx >= 0) danhSachPhieu[idx] = { ...duLieu };
            return { ...duLieu };
          }
          if (entity === DonThuoc) {
            const moi = { ...duLieu, id: duLieu.id || idDonTiep++ };
            danhSachDon.push(moi);
            return { ...moi };
          }
          if (entity === ChiTietDonThuoc) {
            const ds = Array.isArray(duLieu) ? duLieu : [duLieu];
            const kq = ds.map((c) => {
              const moi = { ...c, id: idCtTiep++ };
              danhSachChiTiet.push(moi);
              return moi;
            });
            return Array.isArray(duLieu) ? kq : kq[0];
          }
          if (entity === HoaDon) {
            if (cauHinh.loiKhiLuuHoaDon) {
              throw new Error('Lỗi DB giả lập khi lưu hóa đơn');
            }
            const moi = { ...duLieu, id: duLieu.id || idHdTiep++ };
            danhSachHoaDon.push(moi);
            return { ...moi };
          }
          if (entity === LichHen) {
            const idx = danhSachLich.findIndex((l) => l.id === duLieu.id);
            if (idx >= 0) danhSachLich[idx] = { ...duLieu };
            return { ...duLieu };
          }
          return duLieu;
        }),
      };

      try {
        return await cb(em);
      } catch (err) {
        danhSachLich = snapLich;
        danhSachPhieu = snapPhieu;
        danhSachDon = snapDon;
        danhSachChiTiet = snapCt;
        danhSachHoaDon = snapHd;
        throw err;
      }
    }),
  };

  const svc = new KhamBenhService(
    repoLichHen as any,
    repoBacSi as any,
    repoThuoc as any,
    thoiGian,
    dataSource as any,
  );

  return {
    svc,
    repoLichHen,
    danhSachBacSi,
    danhSachThuoc,
    khoaCalls,
    getState: () => ({
      danhSachLich,
      danhSachPhieu,
      danhSachDon,
      danhSachChiTiet,
      danhSachHoaDon,
    }),
    datGioGiaLap: (gioMoi: string) => {
      mocGio = gioMoi;
    },
  };
}

describe('KhamBenhService – Bước 6a', () => {
  it('tài khoản chưa gắn hồ sơ bác sĩ bị 403', async () => {
    const { svc } = taoMoiTruong();
    await expect(svc.layHangCho(999)).rejects.toThrow(ForbiddenException);
    await expect(svc.layDanhMucThuoc(999)).rejects.toThrow(
      'Tài khoản này chưa được gắn với hồ sơ bác sĩ.',
    );
  });

  it('queue: ví dụ 4 người ra B, D, C, A; waiting đúng; lastVisit lấy bằng 1 truy vấn; bác sĩ A không thấy lịch bác sĩ B', async () => {
    const { svc, repoLichHen } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:15:00',
      lichBanDau: [
        // 4 bệnh nhân DA_DEN hôm nay của bác sĩ 1 (tài khoản 11)
        {
          id: 1, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:30:00',
          gioDen: '08:00:00', soThuTu: 1, loaiDat: LoaiDat.ONLINE, lyDoKham: 'Đau đầu', trangThai: TrangThaiLichHen.DA_DEN,
        },
        {
          id: 2, benhNhanId: 101, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '08:30:00',
          gioDen: '08:20:00', soThuTu: 2, loaiDat: LoaiDat.ONLINE, lyDoKham: 'Ho', trangThai: TrangThaiLichHen.DA_DEN,
        },
        {
          id: 3, benhNhanId: 102, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '08:30:00',
          gioDen: '09:10:00', soThuTu: 3, loaiDat: LoaiDat.VANG_LAI, lyDoKham: 'Sốt', trangThai: TrangThaiLichHen.DA_DEN,
        },
        {
          id: 4, benhNhanId: 103, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:00:00',
          gioDen: '08:50:00', soThuTu: 4, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DA_DEN,
        },
        // Lịch của bác sĩ 2 (không được lọt vào hàng chờ bác sĩ 1)
        {
          id: 5, benhNhanId: 100, bacSiId: 2, ngayKham: '2026-11-24', gioKham: '08:00:00',
          gioDen: '07:55:00', soThuTu: 5, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DA_DEN,
        },
        // Lịch DA_DAT (chưa đến) không nằm trong queue
        {
          id: 6, benhNhanId: 101, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '10:00:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DA_DAT,
        },
        // Lần khám cũ của bệnh nhân 101 tại bác sĩ 2 -> phải hiện trong lastVisit
        {
          id: 7, benhNhanId: 101, bacSiId: 2, ngayKham: '2026-11-10', gioKham: '08:00:00',
          gioDen: '07:55:00', soThuTu: 1, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DA_KHAM,
        },
      ],
      phieuBanDau: [
        { id: 1, lichHenId: 7, trieuChung: 'Ho khan', chanDoan: 'Viêm họng', ketQuaKham: null, ngayTaiKham: null },
      ],
    });

    const hangCho = await svc.layHangCho(11);
    expect(hangCho.map((x) => x.patient.fullName)).toEqual([
      'Trần Văn B',
      'Phạm Văn D',
      'Lê Thị C',
      'Nguyễn Văn A',
    ]);
    expect(hangCho.every((x) => x.status === 'waiting')).toBe(true);
    // A có priorityTime 09:30 > giờ hiện tại 09:15 -> waiting = true
    expect(hangCho[3]).toMatchObject({ priorityTime: '09:30', waiting: true, status: 'waiting', lastVisit: null });
    // C là vãng lai, priorityTime 09:10 <= 09:15 -> waiting = false
    expect(hangCho[2]).toMatchObject({ walkIn: true, priorityTime: '09:10', waiting: false, status: 'waiting' });
    // B có lastVisit từ bác sĩ 2
    expect(hangCho[0].lastVisit).toEqual({
      date: '2026-11-10',
      doctorName: 'Võ Thanh Tùng',
      specialty: 'Nội tổng quát',
      diagnosis: 'Viêm họng',
    });
    // Đúng 2 lần gọi repoLichHen.find: 1 lần lấy hàng chờ + 1 lần lấy toàn bộ lastVisit
    expect(repoLichHen.find).toHaveBeenCalledTimes(2);
  });

  it('medicines: chỉ lấy thuốc đang bán (con_ban = true), sắp theo tên', async () => {
    const { svc } = taoMoiTruong();
    const ds = await svc.layDanhMucThuoc(11);
    expect(ds.map((t) => t.name)).toEqual(['Amoxicillin 500mg', 'Paracetamol 500mg']);
  });

  it('finish có thuốc & đổi giá sau khi kê: tạo đủ 4 bảng, giá đã chụp không đổi', async () => {
    const { svc, danhSachBacSi, danhSachThuoc, getState } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:15:00',
      lichBanDau: [
        {
          id: 10, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:00:00',
          gioDen: '08:55:00', soThuTu: 1, loaiDat: LoaiDat.ONLINE, lyDoKham: 'Sốt', trangThai: TrangThaiLichHen.DA_DEN,
        },
      ],
    });

    await svc.goiVaoKham(10, 11);
    const kq = await svc.ketThucKham(
      10,
      {
        symptom: ' Sốt 39 độ ',
        diagnosis: ' Cảm cúm ',
        recheck: '1w',
        lines: [{ medicineId: 1, qty: 10, usage: 'Sáng 1 tối 1' }],
      },
      11,
    );

    expect(kq).toEqual({
      appointmentId: 10,
      recordId: 1,
      status: TrangThaiLichHen.DA_KHAM,
      prescriptionId: 1,
      invoiceId: 1,
      visitFee: 50000,
      recheckDate: '2026-12-01',
    });

    const s = getState();
    expect(s.danhSachLich[0].trangThai).toBe(TrangThaiLichHen.DA_KHAM);
    expect(s.danhSachPhieu[0]).toMatchObject({
      lichHenId: 10, trieuChung: 'Sốt 39 độ', chanDoan: 'Cảm cúm', ngayTaiKham: '2026-12-01',
    });
    expect(s.danhSachDon[0]).toMatchObject({
      phieuKhamId: 1, trangThai: TrangThaiDonThuoc.CHO_XU_LY, tongTienThuoc: 0,
    });
    expect(s.danhSachChiTiet[0]).toMatchObject({
      thuocId: 1, soLuong: 10, donGia: 1000, cachDung: 'Sáng 1 tối 1',
    });
    expect(s.danhSachHoaDon[0]).toMatchObject({
      phieuKhamId: 1, tienKham: 50000, tienThuoc: 0, tongTien: 50000, trangThai: TrangThaiHoaDon.CHO_THANH_TOAN,
    });

    // Đổi giá bác sĩ và giá thuốc sau khi kê -> hóa đơn & chi tiết cũ KHÔNG đổi
    danhSachBacSi[0].giaKham = 99000;
    danhSachThuoc[0].gia = 9500;
    expect(getState().danhSachHoaDon[0].tienKham).toBe(50000);
    expect(getState().danhSachChiTiet[0].donGia).toBe(1000);
  });

  it('finish không thuốc: prescriptionId là null, không tạo don_thuoc, vẫn tạo hoa_don', async () => {
    const { svc, getState } = taoMoiTruong({
      lichBanDau: [
        {
          id: 10, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:00:00',
          gioDen: '08:55:00', soThuTu: 1, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DA_DEN,
        },
      ],
    });

    await svc.goiVaoKham(10, 11);
    const kq = await svc.ketThucKham(
      10,
      { symptom: 'Khám tổng quát', diagnosis: 'Bình thường' },
      11,
    );
    expect(kq.prescriptionId).toBeNull();
    expect(getState().danhSachDon).toHaveLength(0);
    expect(getState().danhSachHoaDon).toHaveLength(1);
  });

  it('finish lỗi đầu vào, sai trạng thái, khác bác sĩ (404), bấm lần 2 (409), và rollback khi lỗi giữa chừng', async () => {
    const { svc } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:15:00',
      lichBanDau: [
        {
          id: 1, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:00:00',
          gioDen: '08:55:00', soThuTu: 1, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DA_DEN,
        },
        // Chưa đến (DA_DAT)
        {
          id: 2, benhNhanId: 101, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:30:00',
          gioDen: null, soThuTu: null, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DA_DAT,
        },
        // Lịch của bác sĩ 2
        {
          id: 3, benhNhanId: 102, bacSiId: 2, ngayKham: '2026-11-24', gioKham: '09:00:00',
          gioDen: '08:55:00', soThuTu: 2, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DA_DEN,
        },
      ],
    });

    await expect(
      svc.ketThucKham(3, { symptom: 'Ho', diagnosis: 'Cảm' }, 11),
    ).rejects.toThrow(NotFoundException);

    // Chưa gọi vào khám (DA_DEN) -> 400 đúng câu
    await expect(
      svc.ketThucKham(1, { symptom: 'Ho', diagnosis: 'Cảm' }, 11),
    ).rejects.toThrow('Hãy bấm "Gọi vào khám" trước khi ghi bệnh án.');

    await expect(
      svc.ketThucKham(2, { symptom: 'Ho', diagnosis: 'Cảm' }, 11),
    ).rejects.toThrow('Chỉ kết thúc khám được cho bệnh nhân đang khám.');

    // Gọi vào khám xong mới kiểm tra đầu vào
    await svc.goiVaoKham(1, 11);

    await expect(
      svc.ketThucKham(1, { symptom: '   ', diagnosis: 'Cảm' }, 11),
    ).rejects.toThrow('Vui lòng nhập triệu chứng.');

    await expect(
      svc.ketThucKham(1, { symptom: 'Ho', diagnosis: '   ' }, 11),
    ).rejects.toThrow('Vui lòng nhập chẩn đoán / kết quả khám.');

    await expect(
      svc.ketThucKham(1, { symptom: 'Ho', diagnosis: 'Cảm', lines: [{ medicineId: 3, qty: 1 }] }, 11),
    ).rejects.toThrow('Thuốc "Thuốc cũ ngưng bán" đã ngừng bán, không kê được.');

    await expect(
      svc.ketThucKham(1, { symptom: 'Ho', diagnosis: 'Cảm', lines: [{ medicineId: 1, qty: 0 }] }, 11),
    ).rejects.toThrow('Số lượng thuốc "Paracetamol 500mg" phải từ 1 đến 99.');

    await expect(
      svc.ketThucKham(1, { symptom: 'Ho', diagnosis: 'Cảm', lines: [{ medicineId: 1, qty: 100 }] }, 11),
    ).rejects.toThrow('Số lượng thuốc "Paracetamol 500mg" phải từ 1 đến 99.');

    await expect(
      svc.ketThucKham(
        1,
        { symptom: 'Ho', diagnosis: 'Cảm', lines: [{ medicineId: 1, qty: 2 }, { medicineId: 1, qty: 3 }] },
        11,
      ),
    ).rejects.toThrow('Thuốc "Paracetamol 500mg" bị kê 2 lần. Hãy gộp thành 1 dòng.');

    // Kết thúc thành công rồi thử bấm lần 2 -> lỗi (và nếu đồng thời bị trùng phieu_kham -> 409)
    await svc.ketThucKham(1, { symptom: 'Ho', diagnosis: 'Cảm' }, 11);
    await expect(
      svc.ketThucKham(1, { symptom: 'Ho', diagnosis: 'Cảm' }, 11),
    ).rejects.toThrow(BadRequestException);

    // Lỗi trùng DB khi lưu phieu_kham (2 bấm song song) -> 409
    const { svc: svcTrung } = taoMoiTruong({
      giaLapTrungPkDb: true,
      lichBanDau: [
        {
          id: 1, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:00:00',
          gioDen: '08:55:00', soThuTu: 1, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DANG_KHAM,
        },
      ],
    });
    await expect(
      svcTrung.ketThucKham(1, { symptom: 'Ho', diagnosis: 'Cảm' }, 11),
    ).rejects.toThrow(ConflictException);

    // Lỗi giữa chừng khi lưu hóa đơn -> transaction rollback toàn bộ, không còn dòng ghi dở
    const { svc: svcLoiGiuaChung, getState } = taoMoiTruong({
      loiKhiLuuHoaDon: true,
      lichBanDau: [
        {
          id: 1, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:00:00',
          gioDen: '08:55:00', soThuTu: 1, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DANG_KHAM,
        },
      ],
    });
    await expect(
      svcLoiGiuaChung.ketThucKham(
        1,
        { symptom: 'Ho', diagnosis: 'Cảm', lines: [{ medicineId: 1, qty: 2 }] },
        11,
      ),
    ).rejects.toThrow('Lỗi DB giả lập');
    const sauLoi = getState();
    expect(sauLoi.danhSachPhieu).toHaveLength(0);
    expect(sauLoi.danhSachDon).toHaveLength(0);
    expect(sauLoi.danhSachChiTiet).toHaveLength(0);
    expect(sauLoi.danhSachHoaDon).toHaveLength(0);
    expect(sauLoi.danhSachLich[0].trangThai).toBe(TrangThaiLichHen.DANG_KHAM);
  });

  it('done và record: lọc theo q/date, canEdit đúng, sửa bệnh án trong ngày không đổi đơn thuốc & hóa đơn', async () => {
    const { svc, getState } = taoMoiTruong({
      gioGiaLap: '2026-11-24T10:00:00',
      lichBanDau: [
        // Hôm nay đã khám xong
        {
          id: 1, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:00:00',
          gioDen: '08:55:00', soThuTu: 1, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DA_KHAM,
        },
        // Hôm qua đã khám xong
        {
          id: 2, benhNhanId: 101, bacSiId: 1, ngayKham: '2026-11-23', gioKham: '09:00:00',
          gioDen: '08:55:00', soThuTu: 1, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DA_KHAM,
        },
        // Hôm nay chưa khám xong
        {
          id: 3, benhNhanId: 102, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:30:00',
          gioDen: '09:20:00', soThuTu: 2, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DA_DEN,
        },
        // Hôm nay của bác sĩ 2
        {
          id: 4, benhNhanId: 103, bacSiId: 2, ngayKham: '2026-11-24', gioKham: '09:00:00',
          gioDen: '08:55:00', soThuTu: 3, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DA_KHAM,
        },
      ],
      phieuBanDau: [
        { id: 1, lichHenId: 1, trieuChung: 'Ho nhẹ', chanDoan: 'Cảm', ketQuaKham: null, ngayTaiKham: '2026-12-01' },
        { id: 2, lichHenId: 2, trieuChung: 'Đau bụng', chanDoan: 'Rối loạn', ketQuaKham: null, ngayTaiKham: null },
        { id: 3, lichHenId: 4, trieuChung: 'Sốt', chanDoan: 'Cúm', ketQuaKham: null, ngayTaiKham: null },
      ],
      donBanDau: [
        {
          id: 1, phieuKhamId: 1, tongTienThuoc: 0, trangThai: TrangThaiDonThuoc.CHO_XU_LY,
          duocSiId: null, ngayTinhTien: null, ngayGiao: null,
        },
      ],
      chiTietBanDau: [
        { id: 1, donThuocId: 1, thuocId: 1, soLuong: 5, cachDung: 'Uống tối', donGia: 1000 },
      ],
      hoaDonBanDau: [
        {
          id: 1, phieuKhamId: 1, tienKham: 50000, tienThuoc: 0, tongTien: 50000,
          hinhThucThanhToan: HinhThucThanhToan.TIEN_MAT, trangThai: TrangThaiHoaDon.CHO_THANH_TOAN,
          ngayThanhToan: null, thuNganId: null,
        },
      ],
    });

    const homNayDone = await svc.layDanhSachDaKham(11, undefined, 'Văn A');
    expect(homNayDone).toHaveLength(1);
    expect(homNayDone[0]).toMatchObject({
      id: 1,
      recheck: '1w',
      recheckDate: '2026-12-01',
      canEdit: true,
      lines: [{ medicineId: 1, name: 'Paracetamol 500mg', unit: 'viên', qty: 5, usage: 'Uống tối' }],
    });

    const homQuaDone = await svc.layDanhSachDaKham(11, '2026-11-23');
    expect(homQuaDone).toHaveLength(1);
    expect(homQuaDone[0].canEdit).toBe(false);

    // Sửa bệnh án hôm nay -> thành công, đơn thuốc & hóa đơn giữ nguyên
    const sua = await svc.suaBenhAn(
      1,
      { symptom: 'Ho nhiều hơn', diagnosis: 'Viêm phế quản', recheck: '2w' },
      11,
    );
    expect(sua).toEqual({
      appointmentId: 1,
      symptom: 'Ho nhiều hơn',
      diagnosis: 'Viêm phế quản',
      recheck: '2w',
      recheckDate: '2026-12-08',
    });
    expect(getState().danhSachChiTiet[0]).toMatchObject({ thuocId: 1, soLuong: 5, donGia: 1000 });
    expect(getState().danhSachHoaDon[0]).toMatchObject({ tienKham: 50000, tongTien: 50000 });

    // Sửa ngày khác -> 400; chưa khám xong -> 400; bác sĩ khác -> 404
    await expect(
      svc.suaBenhAn(2, { symptom: 'A', diagnosis: 'B', recheck: 'none' }, 11),
    ).rejects.toThrow('Chỉ sửa được bệnh án trong ngày khám.');
    await expect(
      svc.suaBenhAn(3, { symptom: 'A', diagnosis: 'B', recheck: 'none' }, 11),
    ).rejects.toThrow('Chỉ sửa được bệnh án của bệnh nhân đã khám xong.');
    await expect(
      svc.suaBenhAn(4, { symptom: 'A', diagnosis: 'B', recheck: 'none' }, 11),
    ).rejects.toThrow(NotFoundException);
  });

  it('phân quyền: tài khoản không phải BAC_SI gọi endpoint bị 403', () => {
    const guard = new RolesGuard(new Reflector());
    const handler = Object.getOwnPropertyDescriptor(KhamBenhController.prototype, 'layHangCho')?.value;
    const taoContext = (role: string) =>
      ({
        getHandler: () => handler,
        getClass: () => KhamBenhController,
        switchToHttp: () => ({
          getRequest: () => ({ user: { id: 1, role } }),
        }),
      }) as any;

    expect(guard.canActivate(taoContext('BAC_SI'))).toBe(true);
    expect(() => guard.canActivate(taoContext('BENH_NHAN'))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(taoContext('LE_TAN'))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(taoContext('DUOC_SI'))).toThrow(ForbiddenException);
  });
});

describe('KhamBenhService – Bước 6c (gọi vào khám & bỏ qua)', () => {
  it('gọi đầu hàng thành công, khóa BacSi trước LichHen, gọi người thứ 2 bị 409, đang khám gọi người khác bị 409', async () => {
    const { svc, getState, khoaCalls } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:15:00',
      lichBanDau: [
        {
          id: 1, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:00:00',
          gioDen: '08:55:00', soThuTu: 1, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DA_DEN,
        },
        {
          id: 2, benhNhanId: 101, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:30:00',
          gioDen: '09:00:00', soThuTu: 2, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DA_DEN,
        },
      ],
    });

    // Chưa khám ai mà gọi người thứ hai -> 409
    await expect(svc.goiVaoKham(2, 11)).rejects.toThrow(ConflictException);
    await expect(svc.goiVaoKham(2, 11)).rejects.toThrow(
      'Chưa đến lượt bệnh nhân này. Hãy khám theo thứ tự trong hàng chờ.',
    );

    khoaCalls.length = 0;
    const kq = await svc.goiVaoKham(1, 11);
    expect(kq).toEqual({ id: 1, status: TrangThaiLichHen.DANG_KHAM });
    expect(getState().danhSachLich[0].trangThai).toBe(TrangThaiLichHen.DANG_KHAM);
    expect(khoaCalls[0].entity).toBe(BacSi);
    expect(khoaCalls[1].entity).toBe(LichHen);

    // Đang khám #1 mà gọi #2 (lúc này là đầu hàng DA_DEN) -> 409
    await expect(svc.goiVaoKham(2, 11)).rejects.toThrow(ConflictException);
    await expect(svc.goiVaoKham(2, 11)).rejects.toThrow(
      'Bạn đang khám một bệnh nhân khác. Hãy hoàn tất khám trước.',
    );
  });

  it('call bị từ chối khi khác bác sĩ (404), ngày khác (400), không còn DA_DEN (400)', async () => {
    const { svc } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:15:00',
      lichBanDau: [
        {
          id: 1, benhNhanId: 100, bacSiId: 2, ngayKham: '2026-11-24', gioKham: '09:00:00',
          gioDen: '08:55:00', soThuTu: 1, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DA_DEN,
        },
        {
          id: 2, benhNhanId: 101, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '09:00:00',
          gioDen: '08:55:00', soThuTu: 2, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DA_DEN,
        },
        {
          id: 3, benhNhanId: 102, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:00:00',
          gioDen: '08:55:00', soThuTu: 3, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DANG_KHAM,
        },
        {
          id: 4, benhNhanId: 103, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '08:30:00',
          gioDen: '08:25:00', soThuTu: 4, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DA_KHAM,
        },
      ],
    });

    await expect(svc.goiVaoKham(999, 11)).rejects.toThrow(NotFoundException);
    await expect(svc.goiVaoKham(1, 11)).rejects.toThrow('Không tìm thấy lịch hẹn.');
    await expect(svc.goiVaoKham(2, 11)).rejects.toThrow('Chỉ gọi được bệnh nhân của hôm nay.');
    await expect(svc.goiVaoKham(3, 11)).rejects.toThrow('Bệnh nhân này không còn trong hàng chờ.');
    await expect(svc.goiVaoKham(4, 11)).rejects.toThrow('Bệnh nhân này không còn trong hàng chờ.');
  });

  it('GET /doctor/queue trả status và luôn xếp người DANG_KHAM lên đầu danh sách', async () => {
    const { svc } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:15:00',
      lichBanDau: [
        // Đến sớm hơn, hẹn 08:30 nhưng vẫn DA_DEN
        {
          id: 1, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '08:30:00',
          gioDen: '08:20:00', soThuTu: 1, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DA_DEN,
        },
        // Hẹn 09:30 nhưng đang DANG_KHAM -> phải đứng đầu (index 0)
        {
          id: 2, benhNhanId: 101, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:30:00',
          gioDen: '09:00:00', soThuTu: 2, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DANG_KHAM,
        },
      ],
    });

    const hangCho = await svc.layHangCho(11);
    expect(hangCho.map((x) => ({ id: x.id, status: x.status }))).toEqual([
      { id: 2, status: 'examining' },
      { id: 1, status: 'waiting' },
    ]);
  });

  it('skip: đưa DANG_KHAM về DA_DEN, giữ STT, đẩy xuống cuối hàng kể cả khi có người hẹn sau; người tiếp theo gọi được', async () => {
    const { svc, getState } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:15:00',
      lichBanDau: [
        {
          id: 1, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '08:30:00',
          gioDen: '08:20:00', soThuTu: 1, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DA_DEN,
        },
        {
          id: 2, benhNhanId: 101, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:30:00',
          gioDen: '09:00:00', soThuTu: 2, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DA_DEN,
        },
        {
          id: 3, benhNhanId: 102, bacSiId: 2, ngayKham: '2026-11-24', gioKham: '09:00:00',
          gioDen: '08:50:00', soThuTu: 3, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DANG_KHAM,
        },
      ],
    });

    // Không phải DANG_KHAM -> 400; của bác sĩ khác -> 404
    await expect(svc.boQuaLuot(1, 11)).rejects.toThrow('Chỉ bỏ qua được bệnh nhân đang khám.');
    await expect(svc.boQuaLuot(3, 11)).rejects.toThrow('Không tìm thấy lịch hẹn.');
    await expect(svc.boQuaLuot(999, 11)).rejects.toThrow(NotFoundException);

    // Gọi #1 vào khám rồi bỏ qua
    await svc.goiVaoKham(1, 11);
    const kqSkip = await svc.boQuaLuot(1, 11);
    expect(kqSkip).toEqual({ id: 1, status: TrangThaiLichHen.DA_DEN });
    expect(getState().danhSachLich[0]).toMatchObject({
      trangThai: TrangThaiLichHen.DA_DEN,
      soThuTu: 1,
      gioDen: '09:31',
    });

    // #1 xuống cuối hàng sau #2 -> #2 lên đầu hàng và gọi được
    const hangCho = await svc.layHangCho(11);
    expect(hangCho.map((x) => x.id)).toEqual([2, 1]);

    const kqGoi2 = await svc.goiVaoKham(2, 11);
    expect(kqGoi2).toEqual({ id: 2, status: TrangThaiLichHen.DANG_KHAM });
  });

  it('phân quyền: call và skip chỉ cho BAC_SI', () => {
    const guard = new RolesGuard(new Reflector());
    for (const methodName of ['goiVaoKham', 'boQuaLuot'] as const) {
      const handler = Object.getOwnPropertyDescriptor(KhamBenhController.prototype, methodName)?.value;
      const taoContext = (role: string) =>
        ({
          getHandler: () => handler,
          getClass: () => KhamBenhController,
          switchToHttp: () => ({
            getRequest: () => ({ user: { id: 1, role } }),
          }),
        }) as any;

      expect(guard.canActivate(taoContext('BAC_SI'))).toBe(true);
      expect(() => guard.canActivate(taoContext('BENH_NHAN'))).toThrow(ForbiddenException);
      expect(() => guard.canActivate(taoContext('LE_TAN'))).toThrow(ForbiddenException);
    }
  });
});
