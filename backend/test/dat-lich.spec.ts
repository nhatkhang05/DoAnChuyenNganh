
import { describe, it, expect, vi } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { LichHenService } from '../src/lich-hen/lich-hen.service.js';
import { ThoiGianService } from '../src/dung-chung/thoi-gian.service.js';
import { LichLamViec, TrangThaiCa } from '../src/lich-lam-viec/lich-lam-viec.entity.js';
import { LichHen, LoaiDat, TrangThaiLichHen } from '../src/lich-hen/lich-hen.entity.js';
import { BenhNhan } from '../src/benh-nhan/benh-nhan.entity.js';
import { BacSi } from '../src/bac-si/bac-si.entity.js';
import { TrangThaiTaiKhoan } from '../src/tai-khoan/tai-khoan.entity.js';
import { chuanHoaGio } from '../src/dung-chung/quy-tac-lich.js';

function taoThoiGianGia(moc: string) {
  const config = { get: vi.fn().mockReturnValue(moc) } as unknown as ConfigService;
  return new ThoiGianService(config);
}

interface LichTrongBoNho {
  id: number;
  benhNhanId: number;
  bacSiId: number;
  ngayKham: string;
  gioKham: string;
  trangThai: TrangThaiLichHen;
  loaiDat: LoaiDat;
  lyDoKham: string | null;
  lyDoHuy: string | null;
}

function taoMoiTruong(cauHinh: {
  gioGiaLap?: string;
  bacSiMap?: Record<number, { id: number; taiKhoan: { trangThai: TrangThaiTaiKhoan } }>;
  benhNhanMap?: Record<number, { id: number; taiKhoanId: number }>;
  caList?: Array<{
    bacSiId: number;
    ngay: string;
    gioBatDau: string;
    gioKetThuc: string;
    thoiLuongPhut: number;
    trangThai: TrangThaiCa;
  }>;
  lichBanDau?: LichTrongBoNho[];
  saveOverride?: (lh: unknown) => Promise<unknown>;
  truocKhiKhoaLichTrongTx?: (danhSach: LichTrongBoNho[]) => void;
  truocKhiKiemTraCaTrongTx?: (caList: Array<{ bacSiId: number; ngay: string; trangThai: TrangThaiCa }>) => void;
  truocKhiDocBacSiTrongTx?: (
    bacSiMap: Record<number, { id: number; taiKhoan: { trangThai: TrangThaiTaiKhoan } }>,
  ) => void;
  updateOverride?: () => Promise<{ affected: number }>;
} = {}) {
  const danhSachLich: LichTrongBoNho[] = [...(cauHinh.lichBanDau ?? [])];
  let idTiep = danhSachLich.reduce((m, x) => Math.max(m, x.id), 0) + 1;

  const bacSiMap = cauHinh.bacSiMap ?? {
    1: { id: 1, taiKhoan: { trangThai: TrangThaiTaiKhoan.ACTIVE } },
    2: { id: 2, taiKhoan: { trangThai: TrangThaiTaiKhoan.ACTIVE } },
  };
  const benhNhanMap = cauHinh.benhNhanMap ?? {
    10: { id: 100, taiKhoanId: 10 },
    11: { id: 101, taiKhoanId: 11 },
    12: { id: 102, taiKhoanId: 12 },
    13: { id: 103, taiKhoanId: 13 },
    14: { id: 104, taiKhoanId: 14 },
  };
  const caList = cauHinh.caList ?? [
    {
      bacSiId: 1,
      ngay: '2026-11-24',
      gioBatDau: '08:00:00',
      gioKetThuc: '11:30:00',
      thoiLuongPhut: 30,
      trangThai: TrangThaiCa.LAM,
    },
    {
      bacSiId: 1,
      ngay: '2026-11-25',
      gioBatDau: '08:00:00',
      gioKetThuc: '11:30:00',
      thoiLuongPhut: 30,
      trangThai: TrangThaiCa.LAM,
    },
  ];

  const khoaCalls: Array<{ entity: unknown; options: unknown }> = [];
  const demCalls: Array<unknown> = [];

  // Mutex theo bác sĩ và bệnh nhân để mô phỏng SELECT ... FOR UPDATE (pessimistic_write)
  const hangDoiKhoaBacSi = new Map<number, Promise<void>>();
  const hangDoiKhoaBenhNhan = new Map<number, Promise<void>>();

  const layKhoa = async (hangDoi: Map<number, Promise<void>>, id: number, dsGiaiPhong: Array<() => void>) => {
    const truoc = hangDoi.get(id) ?? Promise.resolve();
    let xong!: () => void;
    const hienTai = new Promise<void>((res) => {
      xong = res;
    });
    hangDoi.set(id, truoc.then(() => hienTai));
    dsGiaiPhong.push(xong);
    await truoc;
  };

  const repoLichHen = {
    findOneBy: vi.fn(async (where: { id?: number; benhNhanId?: number }) =>
      danhSachLich.find(
        (x) =>
          (where.id === undefined || x.id === where.id) &&
          (where.benhNhanId === undefined || x.benhNhanId === where.benhNhanId),
      ) ?? null,
    ),
    update: vi.fn(
      async (
        where: { id?: number; benhNhanId?: number; trangThai?: TrangThaiLichHen },
        patch: Partial<LichTrongBoNho>,
      ) => {
        if (cauHinh.updateOverride) {
          return cauHinh.updateOverride();
        }
        let affected = 0;
        for (let i = 0; i < danhSachLich.length; i++) {
          const x = danhSachLich[i];
          if (
            (where.id === undefined || x.id === where.id) &&
            (where.benhNhanId === undefined || x.benhNhanId === where.benhNhanId) &&
            (where.trangThai === undefined || x.trangThai === where.trangThai)
          ) {
            danhSachLich[i] = { ...x, ...patch };
            affected++;
          }
        }
        return { affected };
      },
    ),
    save: vi.fn(async (lh: LichTrongBoNho) => {
      const idx = danhSachLich.findIndex((x) => x.id === lh.id);
      if (idx >= 0) danhSachLich[idx] = { ...lh };
      return lh;
    }),
  };

  const repoBenhNhan = {
    findOneBy: vi.fn(async (where: { taiKhoanId: number }) => benhNhanMap[where.taiKhoanId] ?? null),
  };

  const repoBacSi = {
    findOne: vi.fn(async (opts: { where: { id: number } }) => bacSiMap[opts.where.id] ?? null),
  };

  const repoLichLamViec = {
    find: vi.fn(async (opts: { where: { bacSiId: number; ngay: string; trangThai: TrangThaiCa } }) =>
      caList.filter(
        (ca) =>
          ca.bacSiId === opts.where.bacSiId &&
          ca.ngay === opts.where.ngay &&
          ca.trangThai === opts.where.trangThai,
      ),
    ),
  };

  const dataSource = {
    transaction: vi.fn(async (cb: (em: unknown) => Promise<unknown>) => {
      const dsGiaiPhong: Array<() => void> = [];

      const em = {
        findOne: vi.fn(async (entity: unknown, opts: { where: { id: number; benhNhanId?: number }; lock?: { mode: string } }) => {
          if (opts.lock) khoaCalls.push({ entity, options: opts });
          if (entity === LichHen) {
            cauHinh.truocKhiKhoaLichTrongTx?.(danhSachLich);
            const found = danhSachLich.find(
              (x) =>
                x.id === opts.where.id &&
                (opts.where.benhNhanId === undefined || x.benhNhanId === opts.where.benhNhanId),
            );
            return found ? { ...found } : null;
          }
          if (entity === BenhNhan) {
            if (opts.lock?.mode === 'pessimistic_write') {
              await layKhoa(hangDoiKhoaBenhNhan, opts.where.id, dsGiaiPhong);
            }
            return Object.values(benhNhanMap).find((bn) => bn.id === opts.where.id) ?? null;
          }
          if (entity === BacSi && opts.lock?.mode === 'pessimistic_write') {
            await layKhoa(hangDoiKhoaBacSi, opts.where.id, dsGiaiPhong);
          }
          if (entity === BacSi && !opts.lock) {
            cauHinh.truocKhiDocBacSiTrongTx?.(bacSiMap);
          }
          return bacSiMap[opts.where.id] ?? null;
        }),
        find: vi.fn(async (entity: unknown, opts: { where: { bacSiId: number; ngay: string; trangThai: TrangThaiCa } }) => {
          if (entity === LichLamViec) {
            cauHinh.truocKhiKiemTraCaTrongTx?.(caList);
            return caList.filter(
              (ca) =>
                ca.bacSiId === opts.where.bacSiId &&
                ca.ngay === opts.where.ngay &&
                ca.trangThai === opts.where.trangThai,
            );
          }
          return [];
        }),
        count: vi.fn(async (_entity: unknown, opts: { where: Record<string, any> }) => {
          // Yield 1 tick để chứng minh nếu không khóa trước thì race condition sẽ xảy ra
          await Promise.resolve();
          const w = opts.where;
          demCalls.push(w);
          const boQuaId = w.id?._value;

          return danhSachLich.filter((lh) => {
            if (w.bacSiId !== undefined && lh.bacSiId !== w.bacSiId) return false;
            if (w.benhNhanId !== undefined && lh.benhNhanId !== w.benhNhanId) return false;
            if (w.ngayKham !== undefined) {
              if (w.ngayKham._type === 'moreThanOrEqual') {
                if (lh.ngayKham < w.ngayKham._value) return false;
              } else if (lh.ngayKham !== w.ngayKham) {
                return false;
              }
            }
            if (w.gioKham !== undefined && chuanHoaGio(lh.gioKham) !== chuanHoaGio(w.gioKham)) return false;
            if (boQuaId !== undefined && lh.id === boQuaId) return false;
            if (w.trangThai !== undefined) {
              if (w.trangThai._type === 'not' && w.trangThai._value?._type === 'in') {
                if ((w.trangThai._value._value as TrangThaiLichHen[]).includes(lh.trangThai)) return false;
              } else if (w.trangThai._type === 'in') {
                if (!(w.trangThai._value as TrangThaiLichHen[]).includes(lh.trangThai)) return false;
              } else if (lh.trangThai !== w.trangThai) {
                return false;
              }
            }
            return true;
          }).length;
        }),
        create: vi.fn((_entity: unknown, data: Partial<LichTrongBoNho>) => ({
          id: 0,
          lyDoHuy: null,
          ...data,
        })),
        save: vi.fn(async (_entity: unknown, lh: LichTrongBoNho) => {
          await Promise.resolve();
          if (cauHinh.saveOverride) {
            return cauHinh.saveOverride(lh);
          }
          if (!lh.id) {
            const moi = { ...lh, id: idTiep++ };
            danhSachLich.push(moi);
            return moi;
          }
          const idx = danhSachLich.findIndex((x) => x.id === lh.id);
          if (idx >= 0) danhSachLich[idx] = { ...lh };
          return lh;
        }),
      };

      try {
        return await cb(em);
      } finally {
        for (const giaiPhong of dsGiaiPhong) giaiPhong();
      }
    }),
  };

  const thoiGian = taoThoiGianGia(cauHinh.gioGiaLap ?? '2026-11-24T09:15:00');
  const svc = new LichHenService(
    repoLichHen as any,
    repoBenhNhan as any,
    repoBacSi as any,
    repoLichLamViec as any,
    thoiGian,
    dataSource as any,
  );

  return { svc, danhSachLich, khoaCalls, demCalls, repoLichHen };
}

describe('LichHenService – đặt lịch (POST /appointments)', () => {
  it('đặt thành công vào khung hợp lệ, khóa dòng bác sĩ pessimistic_write trước khi đếm', async () => {
    const { svc, danhSachLich, khoaCalls, demCalls } = taoMoiTruong();
    const kq = await svc.datLich(
      { doctorId: 1, date: '2026-11-24', time: '10:00', reason: ' Đau đầu ' },
      10,
    );

    expect(kq).toEqual({
      id: 1,
      doctorId: 1,
      date: '2026-11-24',
      time: '10:00',
      status: TrangThaiLichHen.DA_DAT,
      reason: 'Đau đầu',
    });
    expect(danhSachLich).toHaveLength(1);
    expect(khoaCalls[0]).toEqual({
      entity: BacSi,
      options: { where: { id: 1 }, lock: { mode: 'pessimistic_write' } },
    });
    expect(demCalls.length).toBeGreaterThanOrEqual(2);
  });

  it('từ chối khi bác sĩ không tồn tại hoặc đang bị khóa', async () => {
    const { svc } = taoMoiTruong({
      bacSiMap: {
        1: { id: 1, taiKhoan: { trangThai: TrangThaiTaiKhoan.LOCKED } },
      },
    });
    await expect(
      svc.datLich({ doctorId: 999, date: '2026-11-24', time: '10:00' }, 10),
    ).rejects.toThrow(NotFoundException);
    await expect(
      svc.datLich({ doctorId: 1, date: '2026-11-24', time: '10:00' }, 10),
    ).rejects.toThrow(BadRequestException);
  });

  it('từ chối ngày quá khứ hoặc sau ngày xa nhất; đúng ngày xa nhất thì đặt được', async () => {
    // Thứ Ba 2026-11-24 -> ngày xa nhất là Chủ nhật 2026-11-29
    const { svc } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:15:00',
      caList: [
        {
          bacSiId: 1, ngay: '2026-11-29', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
        },
        {
          bacSiId: 1, ngay: '2026-11-30', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
        },
      ],
    });
    await expect(
      svc.datLich({ doctorId: 1, date: '2026-11-23', time: '10:00' }, 10),
    ).rejects.toThrow(BadRequestException);
    await expect(
      svc.datLich({ doctorId: 1, date: '2026-11-30', time: '10:00' }, 10),
    ).rejects.toThrow('Lịch tuần sau sẽ mở đặt vào Chủ nhật. Vui lòng chọn ngày sớm hơn.');

    // Đúng Chủ nhật cuối tuần này (2026-11-29) thì đặt được
    const kq = await svc.datLich({ doctorId: 1, date: '2026-11-29', time: '10:00' }, 10);
    expect(kq.date).toBe('2026-11-29');
  });

  it('Chủ nhật đặt được tuần sau; thứ Tư thì chưa đặt được tuần sau', async () => {
    const caTuanSau = [
      {
        bacSiId: 1, ngay: '2026-12-07', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
        thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
      },
    ];

    const { svc: svcThuTu } = taoMoiTruong({
      gioGiaLap: '2026-12-02T09:00:00',
      caList: caTuanSau,
    });
    expect(svcThuTu.layCuaSoDatLich()).toEqual({
      today: '2026-12-02',
      lastBookableDate: '2026-12-06',
    });
    await expect(
      svcThuTu.datLich({ doctorId: 1, date: '2026-12-07', time: '09:00' }, 10),
    ).rejects.toThrow(BadRequestException);

    const { svc: svcChuNhat } = taoMoiTruong({
      gioGiaLap: '2026-12-06T09:00:00',
      caList: caTuanSau,
    });
    expect(svcChuNhat.layCuaSoDatLich()).toEqual({
      today: '2026-12-06',
      lastBookableDate: '2026-12-13',
    });
    const kq = await svcChuNhat.datLich({ doctorId: 1, date: '2026-12-07', time: '09:00' }, 10);
    expect(kq.date).toBe('2026-12-07');
  });

  it('từ chối đặt vào ngày không có ca, ca NGHI, hoặc giờ ngoài ca (12:00)', async () => {
    const { svc } = taoMoiTruong({
      caList: [
        {
          bacSiId: 1,
          ngay: '2026-11-25',
          gioBatDau: '08:00:00',
          gioKetThuc: '11:30:00',
          thoiLuongPhut: 30,
          trangThai: TrangThaiCa.LAM,
        },
        {
          bacSiId: 1,
          ngay: '2026-11-26',
          gioBatDau: '08:00:00',
          gioKetThuc: '11:30:00',
          thoiLuongPhut: 30,
          trangThai: TrangThaiCa.NGHI,
        },
      ],
    });
    await expect(
      svc.datLich({ doctorId: 1, date: '2026-11-27', time: '09:00' }, 10),
    ).rejects.toThrow(ConflictException);

    await expect(
      svc.datLich({ doctorId: 1, date: '2026-11-26', time: '09:00' }, 10),
    ).rejects.toThrow(ConflictException);

    await expect(
      svc.datLich({ doctorId: 1, date: '2026-11-25', time: '12:00' }, 10),
    ).rejects.toThrow(ConflictException);
  });

  it('từ chối khung giờ đã qua hoặc còn < 30 phút (GIO_GIA_LAP = 09:15 -> 09:30 bị từ chối)', async () => {
    const { svc } = taoMoiTruong({ gioGiaLap: '2026-11-24T09:15:00' });
    await expect(
      svc.datLich({ doctorId: 1, date: '2026-11-24', time: '09:00' }, 10),
    ).rejects.toThrow('Khung giờ này đã qua hoặc quá sát giờ khám.');
    await expect(
      svc.datLich({ doctorId: 1, date: '2026-11-24', time: '09:30' }, 10),
    ).rejects.toThrow('Khung giờ này đã qua hoặc quá sát giờ khám.');

    const kq = await svc.datLich({ doctorId: 1, date: '2026-11-24', time: '10:00' }, 10);
    expect(kq.time).toBe('10:00');
  });

  it('từ chối người thứ 4 vào cùng khung; bỏ qua DA_HUY và KHONG_DEN khi đếm', async () => {
    const { svc } = taoMoiTruong({
      lichBanDau: [
        {
          id: 1, benhNhanId: 201, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '10:00:00',
          trangThai: TrangThaiLichHen.DA_DAT, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        },
        {
          id: 2, benhNhanId: 202, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '10:00:00',
          trangThai: TrangThaiLichHen.DA_DEN, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        },
        {
          id: 3, benhNhanId: 203, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '10:00:00',
          trangThai: TrangThaiLichHen.DA_HUY, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: 'Hủy',
        },
        {
          id: 4, benhNhanId: 204, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '10:00:00',
          trangThai: TrangThaiLichHen.KHONG_DEN, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        },
      ],
    });

    const lan3 = await svc.datLich({ doctorId: 1, date: '2026-11-25', time: '10:00' }, 10);
    expect(lan3.status).toBe(TrangThaiLichHen.DA_DAT);

    await expect(
      svc.datLich({ doctorId: 1, date: '2026-11-25', time: '10:00' }, 11),
    ).rejects.toThrow(ConflictException);
  });

  it('lịch DA_HUY không tính vào 3 chỗ của khung', async () => {
    const { svc } = taoMoiTruong({
      lichBanDau: [
        {
          id: 1, benhNhanId: 201, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '10:00:00',
          trangThai: TrangThaiLichHen.DA_HUY, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: 'Hủy 1',
        },
        {
          id: 2, benhNhanId: 202, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '10:00:00',
          trangThai: TrangThaiLichHen.DA_HUY, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: 'Hủy 2',
        },
        {
          id: 3, benhNhanId: 203, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '10:00:00',
          trangThai: TrangThaiLichHen.DA_HUY, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: 'Hủy 3',
        },
      ],
    });

    const kq = await svc.datLich({ doctorId: 1, date: '2026-11-25', time: '10:00' }, 10);
    expect(kq.status).toBe(TrangThaiLichHen.DA_DAT);
  });

  it('5 yêu cầu đặt song song vào 1 khung còn 3 chỗ -> đúng 3 thành công, 2 thất bại', async () => {
    const { svc } = taoMoiTruong();
    const taiKhoanIds = [10, 11, 12, 13, 14];

    const ketQua = await Promise.allSettled(
      taiKhoanIds.map((tkId) =>
        svc.datLich({ doctorId: 1, date: '2026-11-25', time: '10:00' }, tkId),
      ),
    );

    const thanhCong = ketQua.filter((r) => r.status === 'fulfilled');
    const thatBai = ketQua.filter((r) => r.status === 'rejected');
    expect(thanhCong).toHaveLength(3);
    expect(thatBai).toHaveLength(2);
    for (const r of thatBai) {
      expect((r as PromiseRejectedResult).reason).toBeInstanceOf(ConflictException);
    }
  });

  it('từ chối bệnh nhân trùng giờ (cả kiểm tra trong service và bắt lỗi uq_bn_gio từ DB)', async () => {
    const { svc } = taoMoiTruong({
      caList: [
        {
          bacSiId: 1, ngay: '2026-11-25', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
        },
        {
          bacSiId: 2, ngay: '2026-11-25', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
        },
      ],
      lichBanDau: [
        {
          id: 1, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '10:00:00',
          trangThai: TrangThaiLichHen.DA_DAT, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        },
      ],
    });

    await expect(
      svc.datLich({ doctorId: 2, date: '2026-11-25', time: '10:00' }, 10),
    ).rejects.toThrow(ConflictException);

    const { svc: svcDbErr } = taoMoiTruong({
      saveOverride: async () => {
        const err = new Error('Duplicate entry for key uq_bn_gio') as Error & { code: string; errno: number };
        err.code = 'ER_DUP_ENTRY';
        err.errno = 1062;
        throw err;
      },
    });
    await expect(
      svcDbErr.datLich({ doctorId: 1, date: '2026-11-25', time: '10:00' }, 10),
    ).rejects.toThrow(ConflictException);
  });
});

describe('LichHenService – đổi lịch (PATCH) & hủy lịch (cancel)', () => {
  it('đổi lịch sửa chính lịch cũ và áp dụng đủ kiểm tra', async () => {
    const { svc, danhSachLich } = taoMoiTruong({
      lichBanDau: [
        {
          id: 50, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '09:00:00',
          trangThai: TrangThaiLichHen.DA_DAT, loaiDat: LoaiDat.ONLINE, lyDoKham: 'Ho', lyDoHuy: null,
        },
      ],
    });

    await expect(
      svc.doiLich(50, { doctorId: 1, date: '2026-11-25', time: '09:00' }, 10),
    ).rejects.toThrow(BadRequestException);

    const kq = await svc.doiLich(50, { doctorId: 1, date: '2026-11-25', time: '10:30', reason: 'Sốt' }, 10);
    expect(kq).toMatchObject({ id: 50, time: '10:30', reason: 'Sốt' });
    expect(danhSachLich).toHaveLength(1);
  });

  it('hủy lịch ghi DA_HUY và ly_do_huy, từ chối nếu đã qua ngày hoặc không phải DA_DAT', async () => {
    const { svc, danhSachLich } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:15:00',
      lichBanDau: [
        {
          id: 60, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '09:00:00',
          trangThai: TrangThaiLichHen.DA_DAT, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        },
        {
          id: 61, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-23', gioKham: '09:00:00',
          trangThai: TrangThaiLichHen.DA_DAT, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        },
      ],
    });

    const kq = await svc.huyLich(60, 10);
    expect(kq.status).toBe(TrangThaiLichHen.DA_HUY);
    expect(kq.cancelReason).toBe('Bệnh nhân tự hủy');
    expect(danhSachLich[0].trangThai).toBe(TrangThaiLichHen.DA_HUY);

    await expect(svc.huyLich(60, 10)).rejects.toThrow(BadRequestException);

    await expect(svc.huyLich(61, 10)).rejects.toThrow(BadRequestException);
  });

  it('đổi lịch không tự đếm chính nó và khóa lịch cũ bằng pessimistic_write trong transaction', async () => {
    const { svc, khoaCalls, demCalls } = taoMoiTruong({
      caList: [
        {
          bacSiId: 1, ngay: '2026-11-25', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
        },
        {
          bacSiId: 2, ngay: '2026-11-25', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
        },
      ],
      lichBanDau: [
        {
          id: 50, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '09:00:00',
          trangThai: TrangThaiLichHen.DA_DAT, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        },
        {
          id: 51, benhNhanId: 201, bacSiId: 2, ngayKham: '2026-11-25', gioKham: '09:00:00',
          trangThai: TrangThaiLichHen.DA_DAT, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        },
        {
          id: 52, benhNhanId: 202, bacSiId: 2, ngayKham: '2026-11-25', gioKham: '09:00:00',
          trangThai: TrangThaiLichHen.DA_DAT, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        },
      ],
    });

    const kq = await svc.doiLich(50, { doctorId: 2, date: '2026-11-25', time: '09:00' }, 10);
    expect(kq).toMatchObject({ id: 50, doctorId: 2, time: '09:00' });

    // Luôn khóa theo thứ tự: BacSi -> BenhNhan -> LichHen để tránh deadlock
    expect(khoaCalls[0]).toEqual({
      entity: BacSi,
      options: { where: { id: 2 }, lock: { mode: 'pessimistic_write' } },
    });
    expect(khoaCalls[1]).toEqual({
      entity: BenhNhan,
      options: { where: { id: 100 }, lock: { mode: 'pessimistic_write' } },
    });
    expect(khoaCalls[2]).toEqual({
      entity: LichHen,
      options: { where: { id: 50, benhNhanId: 100 }, lock: { mode: 'pessimistic_write' } },
    });
    for (const w of demCalls as Array<{ id?: { _value?: number } }>) {
      expect(w.id?._value).toBe(50);
    }
  });

  it('doiLich từ chối nếu trong transaction trạng thái lịch cũ không còn DA_DAT', async () => {
    const { svc } = taoMoiTruong({
      lichBanDau: [
        {
          id: 70, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '09:00:00',
          trangThai: TrangThaiLichHen.DA_DAT, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        },
      ],
      truocKhiKhoaLichTrongTx: (ds) => {
        ds[0].trangThai = TrangThaiLichHen.DA_DEN;
      },
    });

    await expect(
      svc.doiLich(70, { doctorId: 1, date: '2026-11-25', time: '10:00' }, 10),
    ).rejects.toThrow(BadRequestException);
  });

  it('huyLich dùng UPDATE có điều kiện trangThai DA_DAT và trả BadRequest nếu affected !== 1', async () => {
    const { svc, repoLichHen } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:15:00',
      lichBanDau: [
        {
          id: 80, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '09:00:00',
          trangThai: TrangThaiLichHen.DA_DAT, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        },
      ],
      updateOverride: async () => ({ affected: 0 }),
    });

    await expect(svc.huyLich(80, 10)).rejects.toThrow(BadRequestException);
    expect(repoLichHen.update).toHaveBeenCalledWith(
      { id: 80, benhNhanId: 100, trangThai: TrangThaiLichHen.DA_DAT },
      { trangThai: TrangThaiLichHen.DA_HUY, lyDoHuy: 'Bệnh nhân tự hủy' },
    );
  });

  it('trong transaction: nếu ca vừa chuyển sang NGHI ngay trước khi kiểm tra lại thì từ chối 409', async () => {
    const { svc: svcDat } = taoMoiTruong({
      truocKhiKiemTraCaTrongTx: (dsCa) => {
        for (const ca of dsCa) {
          if (ca.bacSiId === 1 && ca.ngay === '2026-11-25') {
            ca.trangThai = TrangThaiCa.NGHI;
          }
        }
      },
    });

    await expect(
      svcDat.datLich({ doctorId: 1, date: '2026-11-25', time: '10:00' }, 10),
    ).rejects.toThrow(ConflictException);

    const { svc: svcDoi } = taoMoiTruong({
      lichBanDau: [
        {
          id: 90, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '10:30:00',
          trangThai: TrangThaiLichHen.DA_DAT, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        },
      ],
      truocKhiKiemTraCaTrongTx: (dsCa) => {
        for (const ca of dsCa) {
          if (ca.bacSiId === 1 && ca.ngay === '2026-11-25') {
            ca.trangThai = TrangThaiCa.NGHI;
          }
        }
      },
    });

    await expect(
      svcDoi.doiLich(90, { doctorId: 1, date: '2026-11-25', time: '10:00' }, 10),
    ).rejects.toThrow('Bác sĩ không có lịch làm việc vào giờ này.');
  });

  it('gọi thẳng _luuTrongGiaoDich khi ca đã NGHI vẫn bị từ chối ở lớp kiểm tra trong transaction (409)', async () => {
    const { svc } = taoMoiTruong({
      caList: [
        {
          bacSiId: 1,
          ngay: '2026-11-25',
          gioBatDau: '08:00:00',
          gioKetThuc: '11:30:00',
          thoiLuongPhut: 30,
          trangThai: TrangThaiCa.NGHI,
        },
      ],
    });

    const ketQua = (svc as unknown as {
      _luuTrongGiaoDich: (dto: unknown, gio: string, bnId: number) => Promise<unknown>;
    })._luuTrongGiaoDich({ doctorId: 1, date: '2026-11-25', time: '10:00' }, '10:00', 100);

    await expect(ketQua).rejects.toThrow(ConflictException);
    await expect(ketQua).rejects.toThrow('Bác sĩ không có lịch làm việc vào giờ này.');
  });

  it('doiLich từ chối nếu lịch cũ đã qua ngày (400)', async () => {
    const { svc } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:15:00',
      lichBanDau: [
        {
          id: 95, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-23', gioKham: '09:00:00',
          trangThai: TrangThaiLichHen.DA_DAT, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        },
      ],
    });

    await expect(
      svc.doiLich(95, { doctorId: 1, date: '2026-11-25', time: '10:00' }, 10),
    ).rejects.toThrow('Lịch hẹn này đã qua ngày, không thể đổi.');
  });

  it('datLich chặn ngay trong transaction nếu quản trị vừa khóa bác sĩ trước khi lưu (400)', async () => {
    const { svc, danhSachLich } = taoMoiTruong({
      truocKhiDocBacSiTrongTx: (map) => {
        map[1].taiKhoan.trangThai = TrangThaiTaiKhoan.LOCKED;
      },
    });

    const promise = svc.datLich({ doctorId: 1, date: '2026-11-25', time: '09:00' }, 10);
    await expect(promise).rejects.toBeInstanceOf(BadRequestException);
    await expect(promise).rejects.toThrow(
      'Bác sĩ này hiện không nhận lịch. Vui lòng chọn bác sĩ khác.',
    );
    expect(danhSachLich).toHaveLength(0);
  });
});

describe('LichHenService – giới hạn đặt lịch mỗi bệnh nhân (4f)', () => {
  const caHaiBacSiHaiNgay = [
    {
      bacSiId: 1, ngay: '2026-11-24', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
      thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
    },
    {
      bacSiId: 1, ngay: '2026-11-25', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
      thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
    },
    {
      bacSiId: 1, ngay: '2026-11-26', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
      thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
    },
    {
      bacSiId: 2, ngay: '2026-11-25', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
      thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
    },
    {
      bacSiId: 3, ngay: '2026-11-25', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
      thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
    },
  ];

  it('đặt lịch thứ hai cùng bác sĩ cùng ngày bị 409; khác ngày thì được', async () => {
    const { svc } = taoMoiTruong({
      caList: caHaiBacSiHaiNgay,
      lichBanDau: [
        {
          id: 1, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '08:30:00',
          trangThai: TrangThaiLichHen.DA_DAT, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        },
      ],
    });

    await expect(
      svc.datLich({ doctorId: 1, date: '2026-11-25', time: '09:30' }, 10),
    ).rejects.toThrow(
      'Bạn đã có lịch với bác sĩ này trong ngày. Mỗi ngày chỉ đặt tối đa 1 lịch với cùng một bác sĩ.',
    );

    const kq = await svc.datLich({ doctorId: 1, date: '2026-11-26', time: '09:30' }, 10);
    expect(kq.date).toBe('2026-11-26');
  });

  it('đặt lịch thứ ba cùng ngày (khác bác sĩ) bị 409; lịch thứ hai khác bác sĩ thì được', async () => {
    const { svc } = taoMoiTruong({
      bacSiMap: {
        1: { id: 1, taiKhoan: { trangThai: TrangThaiTaiKhoan.ACTIVE } },
        2: { id: 2, taiKhoan: { trangThai: TrangThaiTaiKhoan.ACTIVE } },
        3: { id: 3, taiKhoan: { trangThai: TrangThaiTaiKhoan.ACTIVE } },
      },
      caList: caHaiBacSiHaiNgay,
      lichBanDau: [
        {
          id: 1, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '08:30:00',
          trangThai: TrangThaiLichHen.DA_DAT, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        },
      ],
    });

    // Lịch thứ hai trong ngày (khác bác sĩ) -> được
    const lan2 = await svc.datLich({ doctorId: 2, date: '2026-11-25', time: '09:30' }, 10);
    expect(lan2.doctorId).toBe(2);

    // Lịch thứ ba trong ngày (bác sĩ 3) -> bị 409
    await expect(
      svc.datLich({ doctorId: 3, date: '2026-11-25', time: '10:30' }, 10),
    ).rejects.toThrow('Mỗi ngày bạn chỉ đặt tối đa 2 lịch khám.');
  });

  it('tính gộp DA_DAT, DA_DEN, DANG_KHAM cho cả 3 giới hạn; bỏ qua DA_HUY, KHONG_DEN và ngày quá khứ (tổng sắp tới)', async () => {
    const caNhieuNgay = [
      ...caHaiBacSiHaiNgay,
      {
        bacSiId: 1, ngay: '2026-11-27', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
        thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
      },
      {
        bacSiId: 2, ngay: '2026-11-28', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
        thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
      },
    ];

    // 5 lịch sắp tới gồm 3 DA_DAT + 1 DA_DEN + 1 DANG_KHAM, cộng thêm lịch quá khứ, DA_HUY và KHONG_DEN
    const { svc } = taoMoiTruong({
      gioGiaLap: '2026-11-24T08:00:00',
      caList: caNhieuNgay,
      lichBanDau: [
        // Hôm nay (2026-11-24): 1 DA_DEN bác sĩ 1 + 1 DANG_KHAM bác sĩ 2
        {
          id: 1, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-24', gioKham: '08:30:00',
          trangThai: TrangThaiLichHen.DA_DEN, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        },
        {
          id: 2, benhNhanId: 100, bacSiId: 2, ngayKham: '2026-11-24', gioKham: '09:00:00',
          trangThai: TrangThaiLichHen.DANG_KHAM, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        },
        // Các ngày sắp tới: 3 lịch DA_DAT
        {
          id: 3, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '09:30:00',
          trangThai: TrangThaiLichHen.DA_DAT, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        },
        {
          id: 4, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-26', gioKham: '09:30:00',
          trangThai: TrangThaiLichHen.DA_DAT, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        },
        {
          id: 5, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-27', gioKham: '09:30:00',
          trangThai: TrangThaiLichHen.DA_DAT, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        },
        // Những lịch KHÔNG tính: quá khứ, DA_HUY, KHONG_DEN
        {
          id: 6, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-23', gioKham: '09:30:00',
          trangThai: TrangThaiLichHen.DA_DAT, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        },
        {
          id: 7, benhNhanId: 100, bacSiId: 2, ngayKham: '2026-11-28', gioKham: '09:30:00',
          trangThai: TrangThaiLichHen.DA_HUY, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: 'Hủy',
        },
        {
          id: 8, benhNhanId: 100, bacSiId: 2, ngayKham: '2026-11-28', gioKham: '10:00:00',
          trangThai: TrangThaiLichHen.KHONG_DEN, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        },
      ],
    });

    // Đã có 1 lịch DA_DEN với bác sĩ 1 hôm nay -> bị chặn cùng bác sĩ/ngày
    await expect(
      svc.datLich({ doctorId: 1, date: '2026-11-24', time: '10:30' }, 10),
    ).rejects.toThrow(
      'Bạn đã có lịch với bác sĩ này trong ngày. Mỗi ngày chỉ đặt tối đa 1 lịch với cùng một bác sĩ.',
    );

    // Đang có 5 lịch sắp tới (DA_DAT + DA_DEN + DANG_KHAM) -> đặt ngày mới bác sĩ mới bị chặn
    await expect(
      svc.datLich({ doctorId: 2, date: '2026-11-28', time: '10:30' }, 10),
    ).rejects.toThrow('Bạn đang có 5 lịch chưa khám. Hãy khám hoặc hủy bớt trước khi đặt thêm.');

    // Hủy 1 lịch DA_DAT -> còn 4 lịch sắp tới -> đặt lại được vào ngày 28
    await svc.huyLich(5, 10);
    const kq = await svc.datLich({ doctorId: 2, date: '2026-11-28', time: '10:30' }, 10);
    expect(kq.date).toBe('2026-11-28');
  });

  it('đổi lịch (PATCH) bỏ qua chính lịch đang đổi nhưng vẫn kiểm tra giới hạn với các lịch khác', async () => {
    const { svc } = taoMoiTruong({
      bacSiMap: {
        1: { id: 1, taiKhoan: { trangThai: TrangThaiTaiKhoan.ACTIVE } },
        2: { id: 2, taiKhoan: { trangThai: TrangThaiTaiKhoan.ACTIVE } },
        3: { id: 3, taiKhoan: { trangThai: TrangThaiTaiKhoan.ACTIVE } },
      },
      caList: [
        ...caHaiBacSiHaiNgay,
        {
          bacSiId: 1, ngay: '2026-11-27', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
        },
        {
          bacSiId: 1, ngay: '2026-11-28', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM,
        },
      ],
      lichBanDau: [
        // 5 lịch sắp tới (id 10 là lịch đang đổi)
        {
          id: 10, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '08:30:00',
          trangThai: TrangThaiLichHen.DA_DAT, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        },
        {
          id: 11, benhNhanId: 100, bacSiId: 2, ngayKham: '2026-11-25', gioKham: '09:30:00',
          trangThai: TrangThaiLichHen.DA_DEN, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        },
        {
          id: 12, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-26', gioKham: '08:30:00',
          trangThai: TrangThaiLichHen.DA_DAT, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        },
        {
          id: 13, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-27', gioKham: '08:30:00',
          trangThai: TrangThaiLichHen.DA_DAT, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        },
        {
          id: 14, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-28', gioKham: '08:30:00',
          trangThai: TrangThaiLichHen.DANG_KHAM, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        },
      ],
    });

    // Đổi giờ sang khung khác cùng bác sĩ 1 cùng ngày (dù đang có 5 lịch sắp tới) -> được
    const doiCungBacSi = await svc.doiLich(10, { doctorId: 1, date: '2026-11-25', time: '10:30' }, 10);
    expect(doiCungBacSi.time).toBe('10:30');

    // Đổi lịch 10 sang bác sĩ 2 cùng ngày 25 (đã có lịch 11 với bác sĩ 2) -> bị chặn 1 lịch/bác sĩ/ngày
    await expect(
      svc.doiLich(10, { doctorId: 2, date: '2026-11-25', time: '10:30' }, 10),
    ).rejects.toThrow(
      'Bạn đã có lịch với bác sĩ này trong ngày. Mỗi ngày chỉ đặt tối đa 1 lịch với cùng một bác sĩ.',
    );

    // Đổi lịch 12 (ngày 26) sang bác sĩ 3 ngày 25 (đã có lịch 10 và 11 ngày 25) -> bị chặn 2 lịch/ngày
    await expect(
      svc.doiLich(12, { doctorId: 3, date: '2026-11-25', time: '11:00' }, 10),
    ).rejects.toThrow('Mỗi ngày bạn chỉ đặt tối đa 2 lịch khám.');
  });

  it('hai yêu cầu đặt song song cùng bệnh nhân (hai bác sĩ khác nhau, cùng ngày, đã có 1 lịch) -> chỉ 1 thành công', async () => {
    const { svc } = taoMoiTruong({
      bacSiMap: {
        1: { id: 1, taiKhoan: { trangThai: TrangThaiTaiKhoan.ACTIVE } },
        2: { id: 2, taiKhoan: { trangThai: TrangThaiTaiKhoan.ACTIVE } },
        3: { id: 3, taiKhoan: { trangThai: TrangThaiTaiKhoan.ACTIVE } },
      },
      caList: caHaiBacSiHaiNgay,
      lichBanDau: [
        {
          id: 1, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '08:30:00',
          trangThai: TrangThaiLichHen.DA_DAT, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        },
      ],
    });

    const ketQua = await Promise.allSettled([
      svc.datLich({ doctorId: 2, date: '2026-11-25', time: '09:30' }, 10),
      svc.datLich({ doctorId: 3, date: '2026-11-25', time: '10:30' }, 10),
    ]);

    const thanhCong = ketQua.filter((r) => r.status === 'fulfilled');
    const thatBai = ketQua.filter((r) => r.status === 'rejected');
    expect(thanhCong).toHaveLength(1);
    expect(thatBai).toHaveLength(1);
    expect((thatBai[0] as PromiseRejectedResult).reason).toBeInstanceOf(ConflictException);
    expect(((thatBai[0] as PromiseRejectedResult).reason as Error).message).toBe(
      'Mỗi ngày bạn chỉ đặt tối đa 2 lịch khám.',
    );
  });
});
