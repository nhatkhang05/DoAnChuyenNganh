/**
 * Test Vitest cho LichHenService (đặt lịch, đổi lịch, hủy lịch).
 * Không cần MySQL – dùng mock repository + mô phỏng khóa pessimistic_write trong bộ nhớ.
 */
import { describe, it, expect, vi } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { LichHenService } from '../src/lich-hen/lich-hen.service.js';
import { ThoiGianService } from '../src/dung-chung/thoi-gian.service.js';
import { LichLamViec, TrangThaiCa } from '../src/lich-lam-viec/lich-lam-viec.entity.js';
import { LichHen, LoaiDat, TrangThaiLichHen } from '../src/lich-hen/lich-hen.entity.js';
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

  // Mutex theo bác sĩ để mô phỏng SELECT ... FOR UPDATE (pessimistic_write)
  const hangDoiKhoa = new Map<number, Promise<void>>();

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
      let giaiPhong: (() => void) | null = null;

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
          if (entity === BacSi && opts.lock?.mode === 'pessimistic_write') {
            const truoc = hangDoiKhoa.get(opts.where.id) ?? Promise.resolve();
            let xong!: () => void;
            const hienTai = new Promise<void>((res) => {
              xong = res;
            });
            hangDoiKhoa.set(opts.where.id, truoc.then(() => hienTai));
            giaiPhong = xong;
            await truoc;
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
          const dsTrangThaiBoQua: TrangThaiLichHen[] = w.trangThai?._value?._value ?? [];

          return danhSachLich.filter((lh) => {
            if (w.bacSiId !== undefined && lh.bacSiId !== w.bacSiId) return false;
            if (w.benhNhanId !== undefined && lh.benhNhanId !== w.benhNhanId) return false;
            if (w.ngayKham !== undefined && lh.ngayKham !== w.ngayKham) return false;
            if (w.gioKham !== undefined && chuanHoaGio(lh.gioKham) !== chuanHoaGio(w.gioKham)) return false;
            if (boQuaId !== undefined && lh.id === boQuaId) return false;
            if (dsTrangThaiBoQua.includes(lh.trangThai)) return false;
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
        if (giaiPhong) (giaiPhong as () => void)();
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

    // Thứ Tư 2026-12-02: chưa mở đặt tuần sau (2026-12-07)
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

    // Chủ nhật 2026-12-06: mở đặt tuần sau (2026-12-07..2026-12-13)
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

    // Ngày không có ca (2026-11-27)
    await expect(
      svc.datLich({ doctorId: 1, date: '2026-11-27', time: '09:00' }, 10),
    ).rejects.toThrow(ConflictException);

    // Ngày có ca nhưng trạng thái NGHI (2026-11-26)
    await expect(
      svc.datLich({ doctorId: 1, date: '2026-11-26', time: '09:00' }, 10),
    ).rejects.toThrow(ConflictException);

    // Ngày có ca LAM nhưng đặt giờ ngoài ca (12:00)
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

    // 10:00 còn 45 phút -> đặt được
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

    // Hiện có 2 lịch hiệu lực (id 1, 2) -> người thứ 3 đặt được
    const lan3 = await svc.datLich({ doctorId: 1, date: '2026-11-25', time: '10:00' }, 10);
    expect(lan3.status).toBe(TrangThaiLichHen.DA_DAT);

    // Người thứ 4 -> bị từ chối với 409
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

    // Mô phỏng lỗi DB ER_DUP_ENTRY (uq_bn_gio)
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

    // Không đổi gì -> lỗi
    await expect(
      svc.doiLich(50, { doctorId: 1, date: '2026-11-25', time: '09:00' }, 10),
    ).rejects.toThrow(BadRequestException);

    // Đổi sang 10:30 cùng ngày -> thành công, giữ nguyên id 50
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

    // Hủy lại lần nữa -> không còn DA_DAT -> lỗi
    await expect(svc.huyLich(60, 10)).rejects.toThrow(BadRequestException);

    // Lịch đã qua ngày -> lỗi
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
        // Lịch #50 của bệnh nhân 100 tại bác sĩ 1 lúc 09:00
        {
          id: 50, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '09:00:00',
          trangThai: TrangThaiLichHen.DA_DAT, loaiDat: LoaiDat.ONLINE, lyDoKham: null, lyDoHuy: null,
        },
        // Bác sĩ 2 lúc 09:00 đã có 2 người khác -> còn đúng 1 chỗ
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

    // Đổi từ bác sĩ 1 sang bác sĩ 2 CÙNG ngày giờ 09:00: không được tự đếm chính #50 là trùng giờ
    const kq = await svc.doiLich(50, { doctorId: 2, date: '2026-11-25', time: '09:00' }, 10);
    expect(kq).toMatchObject({ id: 50, doctorId: 2, time: '09:00' });

    // Luôn khóa BacSi trước rồi mới đọc và khóa LichHen để tránh deadlock
    expect(khoaCalls[0]).toEqual({
      entity: BacSi,
      options: { where: { id: 2 }, lock: { mode: 'pessimistic_write' } },
    });
    expect(khoaCalls[1]).toEqual({
      entity: LichHen,
      options: { where: { id: 50, benhNhanId: 100 }, lock: { mode: 'pessimistic_write' } },
    });
    // Các truy vấn đếm đều bỏ qua id = 50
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
        // Mô phỏng lễ tân vừa đổi trạng thái sang DA_DEN ngay trước khi transaction lấy khóa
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
        // Mô phỏng quản trị vừa bấm nghỉ đột xuất ngay giữa lúc đặt lịch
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
