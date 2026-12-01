
import 'reflect-metadata';
import { describe, it, expect, vi } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { DuocSiService } from '../src/duoc-si/duoc-si.service.js';
import { DuocSiController } from '../src/duoc-si/duoc-si.controller.js';
import { ThuNganService } from '../src/thu-ngan/thu-ngan.service.js';
import { ThuNganController } from '../src/thu-ngan/thu-ngan.controller.js';
import { KhamBenhService } from '../src/kham-benh/kham-benh.service.js';
import { RolesGuard } from '../src/auth/roles.guard.js';
import { suyRaTrangThaiDon } from '../src/dung-chung/quy-tac-don-thuoc.js';
import { ThoiGianService } from '../src/dung-chung/thoi-gian.service.js';
import { LichHen, LoaiDat, TrangThaiLichHen } from '../src/lich-hen/lich-hen.entity.js';
import { PhieuKham } from '../src/phieu-kham/phieu-kham.entity.js';
import { DonThuoc, TrangThaiDonThuoc } from '../src/don-thuoc/don-thuoc.entity.js';
import { ChiTietDonThuoc } from '../src/chi-tiet-don-thuoc/chi-tiet-don-thuoc.entity.js';
import { HinhThucThanhToan, HoaDon, TrangThaiHoaDon } from '../src/hoa-don/hoa-don.entity.js';
import { Thuoc } from '../src/thuoc/thuoc.entity.js';

function taoMoiTruong(cauHinh: {
  gioGiaLap?: string;
  tienKhamKieuChu?: boolean;
  lichBanDau?: any[];
  phieuBanDau?: any[];
  donBanDau?: any[];
  chiTietBanDau?: any[];
  hoaDonBanDau?: any[];
  thuocBanDau?: any[];
} = {}) {
  const mocGio = cauHinh.tienKhamKieuChu ? '2026-11-24T10:00:00' : (cauHinh.gioGiaLap ?? '2026-11-24T10:00:00');
  const config = { get: vi.fn(() => mocGio) } as unknown as ConfigService;
  const thoiGian = new ThoiGianService(config);

  const danhSachBacSi = [
    {
      id: 1,
      taiKhoanId: 11,
      giaKham: cauHinh.tienKhamKieuChu ? ('50000' as any) : 50000,
      taiKhoan: { id: 11, hoTen: 'Nguyễn Minh Anh' },
      chuyenKhoa: { id: 1, tenChuyenKhoa: 'Nội tổng quát' },
    },
  ];
  const danhSachBenhNhan = [
    { id: 100, hoTen: 'Nguyễn Văn An', soDienThoai: '0901111222' },
    { id: 101, hoTen: 'Trần Thị Bình', soDienThoai: '0903333444' },
  ];
  const danhSachThuoc = cauHinh.thuocBanDau ?? [
    { id: 1, tenThuoc: 'Paracetamol 500mg', donVi: 'viên', gia: 1000, conBan: true },
    { id: 2, tenThuoc: 'Amoxicillin 500mg', donVi: 'viên', gia: 3000, conBan: true },
  ];
  const danhSachLich: any[] = cauHinh.lichBanDau ? cauHinh.lichBanDau.map((x) => ({ ...x })) : [];
  const danhSachPhieu: any[] = cauHinh.phieuBanDau ? cauHinh.phieuBanDau.map((x) => ({ ...x })) : [];
  const danhSachDon: any[] = cauHinh.donBanDau ? cauHinh.donBanDau.map((x) => ({ ...x })) : [];
  const danhSachChiTiet: any[] = cauHinh.chiTietBanDau ? cauHinh.chiTietBanDau.map((x) => ({ ...x })) : [];
  const danhSachHoaDon: any[] = cauHinh.hoaDonBanDau ? cauHinh.hoaDonBanDau.map((x) => ({ ...x })) : [];

  let idPkTiep = danhSachPhieu.reduce((m, x) => Math.max(m, x.id), 0) + 1;
  let idDtTiep = danhSachDon.reduce((m, x) => Math.max(m, x.id), 0) + 1;
  let idCtTiep = danhSachChiTiet.reduce((m, x) => Math.max(m, x.id), 0) + 1;
  let idHdTiep = danhSachHoaDon.reduce((m, x) => Math.max(m, x.id), 0) + 1;

  const hangDoiKhoaHoaDon = new Map<number, Promise<void>>();
  const khoaCalls: Array<{ entity: unknown; mode?: string }> = [];

  function ganPhieuKham(pkId: number) {
    const pk = danhSachPhieu.find((p) => p.id === pkId);
    if (!pk) return null;
    const lh = danhSachLich.find((l) => l.id === pk.lichHenId);
    const hd = danhSachHoaDon.find((h) => h.phieuKhamId === pk.id) ?? null;
    const dt = danhSachDon.find((d) => d.phieuKhamId === pk.id) ?? null;
    return {
      ...pk,
      lichHen: lh
        ? {
          ...lh,
          benhNhan: danhSachBenhNhan.find((bn) => bn.id === lh.benhNhanId),
          bacSi: danhSachBacSi.find((bs) => bs.id === lh.bacSiId),
        }
        : null,
      hoaDon: hd ? { ...hd } : null,
      donThuoc: dt ? { ...dt } : null,
    };
  }

  function locBetween(val: unknown, where: Record<string, any>, field: string) {
    if (where[field]?._type === 'between') {
      const [tu, den] = where[field]._value as [Date, Date];
      if (!(val instanceof Date)) return false;
      if (val < tu || val > den) return false;
    }
    return true;
  }

  const repoDonThuoc = {
    find: vi.fn(async (opts: { where: Record<string, any> }) => {
      const w = opts.where;
      return danhSachDon
        .filter((dt) => {
          if (w.trangThai !== undefined) {
            if (typeof w.trangThai === 'string' && dt.trangThai !== w.trangThai) return false;
            if (w.trangThai?._type === 'in' && !(w.trangThai._value as TrangThaiDonThuoc[]).includes(dt.trangThai)) {
              return false;
            }
          }
          if (!locBetween(dt.ngayGiao, w, 'ngayGiao')) return false;
          return true;
        })
        .map((dt) => ({
          ...dt,
          phieuKham: ganPhieuKham(dt.phieuKhamId),
          danhSachChiTiet: danhSachChiTiet
            .filter((ct) => ct.donThuocId === dt.id)
            .map((ct) => ({ ...ct, thuoc: danhSachThuoc.find((t) => t.id === ct.thuocId) })),
        }));
    }),
  };

  const repoHoaDon = {
    find: vi.fn(async (opts: { where: Record<string, any> }) => {
      const w = opts.where;
      return danhSachHoaDon
        .filter((hd) => {
          if (w.trangThai !== undefined && hd.trangThai !== w.trangThai) return false;
          if (!locBetween(hd.ngayThanhToan, w, 'ngayThanhToan')) return false;
          return true;
        })
        .map((hd) => ({
          ...hd,
          phieuKham: ganPhieuKham(hd.phieuKhamId),
        }));
    }),
  };

  const repoLichHen = { find: vi.fn(async () => []) };
  const repoBacSi = {
    findOne: vi.fn(async (opts: { where: { taiKhoan?: { id: number } } }) => {
      const bs = danhSachBacSi.find((b) => b.taiKhoanId === opts.where.taiKhoan?.id);
      return bs ? { ...bs } : null;
    }),
  };
  const repoThuoc = { find: vi.fn(async () => danhSachThuoc) };

  const dataSource = {
    transaction: vi.fn(async (cb: (em: unknown) => Promise<unknown>) => {
      const giaiPhongList: Array<() => void> = [];
      const em = {
        findOne: vi.fn(async (entity: unknown, opts: { where: Record<string, any>; lock?: { mode: string } }) => {
          if (opts.lock?.mode) khoaCalls.push({ entity, mode: opts.lock.mode });

          if (entity === HoaDon) {
            if (opts.lock?.mode === 'pessimistic_write') {
              const key = opts.where.id ?? opts.where.phieuKhamId;
              const truoc = hangDoiKhoaHoaDon.get(key) ?? Promise.resolve();
              let xong!: () => void;
              const hienTai = new Promise<void>((res) => {
                xong = res;
              });
              hangDoiKhoaHoaDon.set(key, truoc.then(() => hienTai));
              giaiPhongList.push(xong);
              await truoc;
            }
            const hd = danhSachHoaDon.find(
              (h) =>
                (opts.where.id === undefined || h.id === opts.where.id) &&
                (opts.where.phieuKhamId === undefined || h.phieuKhamId === opts.where.phieuKhamId),
            );
            return hd ? { ...hd } : null;
          }
          if (entity === DonThuoc) {
            const dt = danhSachDon.find(
              (d) =>
                (opts.where.id === undefined || d.id === opts.where.id) &&
                (opts.where.phieuKhamId === undefined || d.phieuKhamId === opts.where.phieuKhamId),
            );
            return dt ? { ...dt } : null;
          }
          if (entity === LichHen) {
            const lh = danhSachLich.find((l) => l.id === opts.where.id);
            return lh ? { ...lh } : null;
          }
          if (entity === PhieuKham) {
            const pk = danhSachPhieu.find((p) => p.lichHenId === opts.where.lichHenId);
            return pk ? { ...pk } : null;
          }
          return null;
        }),
        find: vi.fn(async (entity: unknown, opts: { where: Record<string, any> }) => {
          if (entity === ChiTietDonThuoc) {
            return danhSachChiTiet
              .filter((c) => c.donThuocId === opts.where.donThuocId)
              .map((c) => ({ ...c }));
          }
          if (entity === Thuoc) {
            const ids = opts.where.id?._value ?? [];
            return danhSachThuoc.filter((t) => ids.includes(t.id)).map((t) => ({ ...t }));
          }
          return [];
        }),
        create: vi.fn((_entity: unknown, data: Record<string, any>) => ({ id: 0, ...data })),
        save: vi.fn(async (entity: unknown, duLieu: any) => {
          await Promise.resolve();
          if (entity === PhieuKham) {
            const moi = { ...duLieu, id: duLieu.id || idPkTiep++ };
            danhSachPhieu.push(moi);
            return { ...moi };
          }
          if (entity === DonThuoc) {
            if (!duLieu.id) {
              const moi = { ...duLieu, id: idDtTiep++ };
              danhSachDon.push(moi);
              return { ...moi };
            }
            const idx = danhSachDon.findIndex((d) => d.id === duLieu.id);
            if (idx >= 0) danhSachDon[idx] = { ...duLieu };
            return { ...duLieu };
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
            if (!duLieu.id) {
              const moi = { ...duLieu, id: idHdTiep++ };
              danhSachHoaDon.push(moi);
              return { ...moi };
            }
            const idx = danhSachHoaDon.findIndex((h) => h.id === duLieu.id);
            if (idx >= 0) danhSachHoaDon[idx] = { ...duLieu };
            return { ...duLieu };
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
      } finally {
        for (const giaiPhong of giaiPhongList) giaiPhong();
      }
    }),
  };

  const duocSiSvc = new DuocSiService(repoDonThuoc as any, thoiGian, dataSource as any);
  const thuNganSvc = new ThuNganService(repoHoaDon as any, thoiGian, dataSource as any);
  const khamBenhSvc = new KhamBenhService(
    repoLichHen as any,
    repoBacSi as any,
    repoThuoc as any,
    thoiGian,
    dataSource as any,
  );

  return {
    duocSiSvc,
    thuNganSvc,
    khamBenhSvc,
    danhSachThuoc,
    danhSachHoaDon,
    danhSachDon,
    khoaCalls,
  };
}

describe('suyRaTrangThaiDon', () => {
  it('suy ra đúng đủ 4 trạng thái hiển thị', () => {
    expect(suyRaTrangThaiDon(TrangThaiDonThuoc.CHO_XU_LY, false)).toBe('new');
    expect(suyRaTrangThaiDon(TrangThaiDonThuoc.DA_TINH_TIEN, false)).toBe('waitingPay');
    expect(suyRaTrangThaiDon(TrangThaiDonThuoc.DA_TINH_TIEN, true)).toBe('paid');
    expect(suyRaTrangThaiDon(TrangThaiDonThuoc.DA_GIAO, true)).toBe('delivered');
  });
});

describe('Dược sĩ & Thu ngân – Bước 6b', () => {
  it('trọn luồng: bác sĩ kết thúc khám -> dược sĩ tính tiền -> thu ngân thu -> dược sĩ giao (new -> waitingPay -> paid -> delivered)', async () => {
    const { duocSiSvc, thuNganSvc, khamBenhSvc, danhSachThuoc, khoaCalls } = taoMoiTruong({
      lichBanDau: [
        {
          id: 1, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:00:00',
          gioDen: '08:55:00', soThuTu: 1, loaiDat: LoaiDat.ONLINE, lyDoKham: 'Sốt',
          trangThai: TrangThaiLichHen.DANG_KHAM,
        },
      ],
    });

    const kqKham = await khamBenhSvc.ketThucKham(
      1,
      {
        symptom: 'Sốt cao',
        diagnosis: 'Viêm họng',
        recheck: '1w',
        lines: [
          { medicineId: 1, qty: 10, usage: 'Sáng 1 tối 1' },
          { medicineId: 2, qty: 5, usage: 'Sau ăn' },
        ],
      },
      11,
    );
    const donId = kqKham.prescriptionId!;
    const hoaDonId = kqKham.invoiceId;

    let dsDon = await duocSiSvc.layDanhSach('pending');
    expect(dsDon[0]).toMatchObject({ id: donId, status: 'new', drugFee: null, total: null, paid: false });
    let dsHd = await thuNganSvc.layDanhSach('pending');
    expect(dsHd[0]).toMatchObject({
      id: hoaDonId, drugFee: null, total: null, hasPrescription: true, prescriptionStatus: 'new', canPay: false,
    });
    await expect(thuNganSvc.thuTien(hoaDonId, 30)).rejects.toThrow(
      'Dược sĩ chưa tính tiền thuốc nên chưa thu tiền được.',
    );

    danhSachThuoc[0].gia = 99000;
    danhSachThuoc[1].gia = 99000;

    khoaCalls.length = 0;
    const kqTinh = await duocSiSvc.tinhTienThuoc(donId, 20);
    expect(kqTinh).toEqual({
      id: donId, status: 'waitingPay', drugFee: 25000, visitFee: 50000, total: 75000,
    });
    expect(khoaCalls[0].entity).toBe(HoaDon);
    expect(khoaCalls[1].entity).toBe(DonThuoc);

    await expect(duocSiSvc.tinhTienThuoc(donId, 20)).rejects.toThrow(
      'Đơn thuốc này đã được tính tiền rồi.',
    );
    await expect(duocSiSvc.giaoThuoc(donId, 20)).rejects.toThrow(
      'Bệnh nhân chưa thanh toán nên chưa giao thuốc được.',
    );

    dsHd = await thuNganSvc.layDanhSach('pending');
    expect(dsHd[0]).toMatchObject({
      prescriptionStatus: 'waitingPay', drugFee: 25000, total: 75000, canPay: true,
    });

    await expect(thuNganSvc.thuTien(hoaDonId, 30, 'transfer')).rejects.toThrow(
      'Hình thức thanh toán này chưa được hỗ trợ. Hiện chỉ thu tiền mặt.',
    );
    const kqThu = await thuNganSvc.thuTien(hoaDonId, 30);
    expect(kqThu).toMatchObject({
      id: hoaDonId, paid: true, method: 'cash', total: 75000, hasPrescription: true,
    });
    await expect(thuNganSvc.thuTien(hoaDonId, 30)).rejects.toThrow('Hóa đơn này đã thanh toán rồi.');

    dsDon = await duocSiSvc.layDanhSach('pending');
    expect(dsDon[0]).toMatchObject({ id: donId, status: 'paid', paid: true });

    // 4. Dược sĩ giao thuốc -> status = delivered; giao lần hai -> 400
    const kqGiao = await duocSiSvc.giaoThuoc(donId, 20);
    expect(kqGiao).toMatchObject({ id: donId, status: 'delivered' });
    await expect(duocSiSvc.giaoThuoc(donId, 20)).rejects.toThrow('Đơn thuốc này đã giao rồi.');

    expect(await duocSiSvc.layDanhSach('pending')).toHaveLength(0);
    expect(await duocSiSvc.layDanhSach('delivered')).toHaveLength(1);
  });

  it('hóa đơn không có đơn thuốc: thu ngay được (canPay: true, drugFee: 0); lọc pending cả ngày cũ, paid/delivered chỉ hôm nay', async () => {
    const { duocSiSvc, thuNganSvc } = taoMoiTruong({
      gioGiaLap: '2026-11-24T10:00:00',
      lichBanDau: [
        {
          id: 1, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-23', gioKham: '09:00:00',
          gioDen: '08:55:00', soThuTu: 1, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DA_KHAM,
        },
        {
          id: 2, benhNhanId: 101, bacSiId: 1, ngayKham: '2026-11-23', gioKham: '10:00:00',
          gioDen: '09:55:00', soThuTu: 2, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DA_KHAM,
        },
        {
          id: 3, benhNhanId: 101, bacSiId: 1, ngayKham: '2026-11-23', gioKham: '11:00:00',
          gioDen: '10:55:00', soThuTu: 3, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DA_KHAM,
        },
      ],
      phieuBanDau: [
        { id: 1, lichHenId: 1 },
        { id: 2, lichHenId: 2 },
        { id: 3, lichHenId: 3 },
      ],
      donBanDau: [
        {
          id: 1, phieuKhamId: 2, tongTienThuoc: 12000, trangThai: TrangThaiDonThuoc.DA_TINH_TIEN,
          duocSiId: 20, ngayTinhTien: new Date(2026, 10, 23, 10, 30), ngayGiao: null,
        },
        {
          id: 2, phieuKhamId: 3, tongTienThuoc: 5000, trangThai: TrangThaiDonThuoc.DA_GIAO,
          duocSiId: 20, ngayTinhTien: new Date(2026, 10, 23, 11, 10), ngayGiao: new Date(2026, 10, 23, 11, 20),
        },
      ],
      hoaDonBanDau: [
        {
          id: 1, phieuKhamId: 1, tienKham: 50000, tienThuoc: 0, tongTien: 50000,
          hinhThucThanhToan: HinhThucThanhToan.TIEN_MAT, trangThai: TrangThaiHoaDon.CHO_THANH_TOAN,
          ngayThanhToan: null, thuNganId: null,
        },
        {
          id: 2, phieuKhamId: 2, tienKham: 50000, tienThuoc: 12000, tongTien: 62000,
          hinhThucThanhToan: HinhThucThanhToan.TIEN_MAT, trangThai: TrangThaiHoaDon.DA_THANH_TOAN,
          ngayThanhToan: new Date(2026, 10, 23, 10, 40), thuNganId: 30,
        },
      ],
    });

    const hdPending = await thuNganSvc.layDanhSach('pending');
    expect(hdPending).toHaveLength(1);
    expect(hdPending[0]).toMatchObject({
      id: 1, date: '2026-11-23', drugFee: 0, total: 50000, hasPrescription: false, prescriptionStatus: null, canPay: true,
    });
    expect(await thuNganSvc.layDanhSach('paid')).toHaveLength(0);

    const thu1 = await thuNganSvc.thuTien(1, 30);
    expect(thu1).toMatchObject({ id: 1, paid: true, total: 50000, hasPrescription: false });
    expect(await thuNganSvc.layDanhSach('paid')).toHaveLength(1);

    const donPending = await duocSiSvc.layDanhSach('pending');
    expect(donPending.map((d) => d.id)).toEqual([1]);
    expect(await duocSiSvc.layDanhSach('delivered')).toHaveLength(0);
  });

  it('hai lần thu tiền hoặc giao thuốc cùng lúc: chỉ một lần thành công', async () => {
    const { duocSiSvc, thuNganSvc } = taoMoiTruong({
      lichBanDau: [
        {
          id: 1, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:00:00',
          gioDen: '08:55:00', soThuTu: 1, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DA_KHAM,
        },
      ],
      phieuBanDau: [{ id: 1, lichHenId: 1 }],
      donBanDau: [
        {
          id: 1, phieuKhamId: 1, tongTienThuoc: 10000, trangThai: TrangThaiDonThuoc.DA_TINH_TIEN,
          duocSiId: 20, ngayTinhTien: new Date(2026, 10, 24, 9, 30), ngayGiao: null,
        },
      ],
      hoaDonBanDau: [
        {
          id: 1, phieuKhamId: 1, tienKham: 50000, tienThuoc: 10000, tongTien: 60000,
          hinhThucThanhToan: HinhThucThanhToan.TIEN_MAT, trangThai: TrangThaiHoaDon.CHO_THANH_TOAN,
          ngayThanhToan: null, thuNganId: null,
        },
      ],
    });

    // Thu đồng thời 2 lần -> đúng 1 thành công, 1 lỗi 400
    const kqThu = await Promise.allSettled([
      thuNganSvc.thuTien(1, 30),
      thuNganSvc.thuTien(1, 31),
    ]);
    expect(kqThu.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(kqThu.filter((r) => r.status === 'rejected')).toHaveLength(1);
    const loiThu = kqThu.find((r) => r.status === 'rejected') as PromiseRejectedResult;
    expect(loiThu.reason).toBeInstanceOf(BadRequestException);

    // Giao đồng thời 2 lần -> đúng 1 thành công, 1 lỗi 400
    const kqGiao = await Promise.allSettled([
      duocSiSvc.giaoThuoc(1, 20),
      duocSiSvc.giaoThuoc(1, 21),
    ]);
    expect(kqGiao.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(kqGiao.filter((r) => r.status === 'rejected')).toHaveLength(1);
  });

  it('mọi số tiền trả ra JSON đều là kiểu number (ép kiểu khi DB DECIMAL trả dạng chuỗi)', async () => {
    const { duocSiSvc, thuNganSvc } = taoMoiTruong({
      lichBanDau: [
        {
          id: 1, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '09:00:00',
          gioDen: '08:55:00', soThuTu: 1, loaiDat: LoaiDat.ONLINE, lyDoKham: null, trangThai: TrangThaiLichHen.DA_KHAM,
        },
      ],
      phieuBanDau: [{ id: 1, lichHenId: 1 }],
      donBanDau: [
        {
          id: 1, phieuKhamId: 1, tongTienThuoc: '0' as any, trangThai: TrangThaiDonThuoc.CHO_XU_LY,
          duocSiId: null, ngayTinhTien: null, ngayGiao: null,
        },
      ],
      chiTietBanDau: [
        { id: 1, donThuocId: 1, thuocId: 2, soLuong: 2, cachDung: 'Tối 1', donGia: '3000' as any },
      ],
      hoaDonBanDau: [
        {
          id: 1, phieuKhamId: 1, tienKham: '50000' as any, tienThuoc: '0' as any, tongTien: '50000' as any,
          hinhThucThanhToan: HinhThucThanhToan.TIEN_MAT, trangThai: TrangThaiHoaDon.CHO_THANH_TOAN,
          ngayThanhToan: null, thuNganId: null,
        },
      ],
    });

    const tinh = await duocSiSvc.tinhTienThuoc(1, 20);
    expect(tinh.visitFee).toBe(50000);
    expect(tinh.drugFee).toBe(6000);
    expect(tinh.total).toBe(56000);
    expect(typeof tinh.visitFee).toBe('number');
    expect(typeof tinh.drugFee).toBe('number');
    expect(typeof tinh.total).toBe('number');

    const dsDon = await duocSiSvc.layDanhSach('pending');
    expect(typeof dsDon[0].lines[0].unitPrice).toBe('number');
    expect(typeof dsDon[0].lines[0].amount).toBe('number');
    expect(dsDon[0].lines[0].amount).toBe(6000);

    const dsHd = await thuNganSvc.layDanhSach('pending');
    expect(dsHd[0].total).toBe(56000);
    expect(typeof dsHd[0].visitFee).toBe('number');
    expect(typeof dsHd[0].drugFee).toBe('number');
    expect(typeof dsHd[0].total).toBe('number');

    const thu = await thuNganSvc.thuTien(1, 30);
    expect(thu.total).toBe(56000);
    expect(typeof thu.total).toBe('number');
  });

  it('phân quyền: sai vai trò (bác sĩ gọi /pharmacy, dược sĩ gọi /cashier) bị 403', () => {
    const guard = new RolesGuard(new Reflector());
    const handlerDuoc = Object.getOwnPropertyDescriptor(DuocSiController.prototype, 'layDanhSach')?.value;
    const handlerThu = Object.getOwnPropertyDescriptor(ThuNganController.prototype, 'layDanhSach')?.value;

    const ctx = (handler: unknown, cls: unknown, role: string) =>
      ({
        getHandler: () => handler,
        getClass: () => cls,
        switchToHttp: () => ({ getRequest: () => ({ user: { id: 1, role } }) }),
      }) as any;

    expect(guard.canActivate(ctx(handlerDuoc, DuocSiController, 'DUOC_SI'))).toBe(true);
    expect(() => guard.canActivate(ctx(handlerDuoc, DuocSiController, 'BAC_SI'))).toThrow(ForbiddenException);

    expect(guard.canActivate(ctx(handlerThu, ThuNganController, 'THU_NGAN'))).toBe(true);
    expect(() => guard.canActivate(ctx(handlerThu, ThuNganController, 'DUOC_SI'))).toThrow(ForbiddenException);
  });
});
