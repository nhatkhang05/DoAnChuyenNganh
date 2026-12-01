/**
 * Test Vitest cho LichLamViecService (phần Quản trị xếp ca).
 * Không cần MySQL – dùng mock repository + lưu trữ trong bộ nhớ.
 */
import { describe, it, expect, vi } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { LichLamViecService } from '../src/lich-lam-viec/lich-lam-viec.service.js';
import { LichLamViec, TrangThaiCa } from '../src/lich-lam-viec/lich-lam-viec.entity.js';
import { BacSi } from '../src/bac-si/bac-si.entity.js';
import { LichHen, LoaiDat, TrangThaiLichHen } from '../src/lich-hen/lich-hen.entity.js';
import { ThongBao } from '../src/thong-bao/thong-bao.entity.js';
import { LichHenService } from '../src/lich-hen/lich-hen.service.js';
import { TrangThaiTaiKhoan } from '../src/tai-khoan/tai-khoan.entity.js';
import { ThoiGianService } from '../src/dung-chung/thoi-gian.service.js';
import { chuanHoaGio } from '../src/dung-chung/quy-tac-lich.js';

function taoThoiGianGia(moc: string) {
  const config = { get: vi.fn().mockReturnValue(moc) } as unknown as ConfigService;
  return new ThoiGianService(config);
}

interface CaBoNho {
  id: number;
  bacSiId: number;
  ngay: string;
  gioBatDau: string;
  gioKetThuc: string;
  thoiLuongPhut: number;
  trangThai: TrangThaiCa;
  lyDoNghi: string | null;
  bacSi?: { taiKhoan?: { hoTen: string }; chuyenKhoa?: { tenChuyenKhoa: string } };
}

interface LichBoNho {
  id: number;
  benhNhanId?: number;
  bacSiId: number;
  ngayKham: string;
  gioKham: string;
  trangThai: TrangThaiLichHen;
  loaiDat?: LoaiDat;
  lyDoKham?: string | null;
  lyDoHuy?: string | null;
  benhNhan?: { id?: number; taiKhoanId: number | null; hoTen: string; soDienThoai: string };
}

interface ThongBaoBoNho {
  id: number;
  taiKhoanId: number;
  loai: string;
  noiDung: string;
  daDoc: boolean;
}

interface BacSiBoNho {
  id: number;
  taiKhoan: { id?: number; hoTen: string; trangThai: TrangThaiTaiKhoan };
  chuyenKhoa?: { id: number; tenChuyenKhoa: string };
}

function taoMoiTruong(cauHinh: {
  gioGiaLap?: string;
  bacSiMap?: Record<number, BacSiBoNho>;
  benhNhanMap?: Record<number, { id: number; taiKhoanId: number; hoTen: string; soDienThoai: string }>;
  caBanDau?: CaBoNho[];
  lichBanDau?: LichBoNho[];
} = {}) {
  const danhSachCa: CaBoNho[] = cauHinh.caBanDau ? cauHinh.caBanDau.map((c) => ({ ...c })) : [];
  const danhSachLich: LichBoNho[] = cauHinh.lichBanDau ? cauHinh.lichBanDau.map((l) => ({ ...l })) : [];
  const danhSachThongBao: ThongBaoBoNho[] = [];
  let idTiep = danhSachCa.reduce((m, c) => Math.max(m, c.id), 0) + 1;
  let idLichTiep = danhSachLich.reduce((m, l) => Math.max(m, l.id), 0) + 1;
  let idTbTiep = 1;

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
    21: { id: 100, taiKhoanId: 21, hoTen: 'Nguyễn Văn An', soDienThoai: '0901111222' },
  };
  const khoaCalls: Array<{ entity: unknown; options: unknown }> = [];

  function ganQuanHeCa(ca: CaBoNho) {
    return {
      ...ca,
      bacSi: ca.bacSi ?? bacSiMap[ca.bacSiId],
    };
  }

  function locCaTheoWhere(where: Record<string, any>) {
    return danhSachCa
      .filter((ca) => {
        if (where.id !== undefined && ca.id !== where.id) return false;
        if (where.bacSiId !== undefined) {
          if (typeof where.bacSiId === 'number' && ca.bacSiId !== where.bacSiId) return false;
          if (where.bacSiId?._type === 'not' && ca.bacSiId === where.bacSiId._value) return false;
        }
        if (where.trangThai !== undefined && ca.trangThai !== where.trangThai) return false;
        if (where.ngay !== undefined) {
          if (typeof where.ngay === 'string' && ca.ngay !== where.ngay) return false;
          if (where.ngay?._type === 'between') {
            const [tu, den] = where.ngay._value as [string, string];
            if (ca.ngay < tu || ca.ngay > den) return false;
          }
        }
        return true;
      })
      .map(ganQuanHeCa);
  }

  function locLichTheoWhere(where: Record<string, any>) {
    return danhSachLich.filter((lh) => {
      if (where.bacSiId !== undefined) {
        if (typeof where.bacSiId === 'number' && lh.bacSiId !== where.bacSiId) return false;
        if (where.bacSiId?._type === 'in' && !(where.bacSiId._value as number[]).includes(lh.bacSiId)) return false;
      }
      if (where.benhNhanId !== undefined && lh.benhNhanId !== where.benhNhanId) return false;
      if (where.ngayKham !== undefined) {
        if (typeof where.ngayKham === 'string' && lh.ngayKham !== where.ngayKham) return false;
        if (where.ngayKham?._type === 'in' && !(where.ngayKham._value as string[]).includes(lh.ngayKham)) return false;
      }
      if (where.gioKham !== undefined && chuanHoaGio(lh.gioKham) !== chuanHoaGio(where.gioKham)) return false;
      if (where.trangThai?._type === 'in') {
        if (!(where.trangThai._value as TrangThaiLichHen[]).includes(lh.trangThai)) return false;
      }
      if (where.trangThai?._type === 'not' && where.trangThai._value?._type === 'in') {
        if ((where.trangThai._value._value as TrangThaiLichHen[]).includes(lh.trangThai)) return false;
      }
      return true;
    });
  }

  const repoCa = {
    createQueryBuilder: vi.fn(() => {
      const filters: { from?: string; to?: string; doctorId?: number } = {};
      const qb = {
        leftJoinAndSelect: vi.fn().mockReturnThis(),
        orderBy: vi.fn().mockReturnThis(),
        addOrderBy: vi.fn().mockReturnThis(),
        andWhere: vi.fn((sql: string, params: Record<string, any>) => {
          if (sql.includes('ca.ngay >=')) filters.from = params.from;
          if (sql.includes('ca.ngay <=')) filters.to = params.to;
          if (sql.includes('ca.bacSiId =')) filters.doctorId = params.doctorId;
          return qb;
        }),
        getMany: vi.fn(async () =>
          danhSachCa
            .filter((ca) => {
              if (filters.from && ca.ngay < filters.from) return false;
              if (filters.to && ca.ngay > filters.to) return false;
              if (filters.doctorId !== undefined && ca.bacSiId !== filters.doctorId) return false;
              return true;
            })
            .map(ganQuanHeCa),
        ),
      };
      return qb;
    }),
    find: vi.fn(async (opts: { where: Record<string, any> }) => locCaTheoWhere(opts.where)),
    create: vi.fn((data: Partial<CaBoNho>) => ({ id: 0, lyDoNghi: null, ...data }) as CaBoNho),
  };

  const repoBacSi = {
    findOne: vi.fn(async (opts: { where: { id?: number; taiKhoan?: { id: number } } }) => {
      if (opts.where.id !== undefined) return bacSiMap[opts.where.id] ?? null;
      if (opts.where.taiKhoan?.id !== undefined) {
        return Object.values(bacSiMap).find((b) => b.taiKhoan.id === opts.where.taiKhoan?.id) ?? null;
      }
      return null;
    }),
  };

  const repoLichHen = {
    find: vi.fn(async (opts: { where: Record<string, any> }) => locLichTheoWhere(opts.where)),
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
        findOne: vi.fn(async (entity: unknown, opts: { where: { id: number }; lock?: { mode: string } }) => {
          khoaCalls.push({ entity, options: opts });
          if (entity === BacSi) return bacSiMap[opts.where.id] ?? null;
          if (entity === LichLamViec) {
            const ca = danhSachCa.find((c) => c.id === opts.where.id);
            return ca ? { ...ca } : null;
          }
          return null;
        }),
        find: vi.fn(async (entity: unknown, opts: { where: Record<string, any> }) => {
          if (entity === LichLamViec) return locCaTheoWhere(opts.where);
          if (entity === LichHen) return locLichTheoWhere(opts.where);
          return [];
        }),
        count: vi.fn(async (_entity: unknown, opts: { where: Record<string, any> }) =>
          locLichTheoWhere(opts.where).length,
        ),
        create: vi.fn((entity: unknown, data: Record<string, any>) => {
          if (entity === ThongBao) return { id: 0, ...data };
          return { id: 0, lyDoHuy: null, lyDoNghi: null, ...data };
        }),
        save: vi.fn(async (entity: unknown, duLieu: any) => {
          if (entity === ThongBao) {
            const ds = Array.isArray(duLieu) ? duLieu : [duLieu];
            const kq = ds.map((tb) => {
              const moi = { ...tb, id: tb.id || idTbTiep++ };
              danhSachThongBao.push(moi);
              return moi;
            });
            return Array.isArray(duLieu) ? kq : kq[0];
          }
          if (entity === LichHen) {
            const ds = Array.isArray(duLieu) ? duLieu : [duLieu];
            const kq = ds.map((lh) => {
              if (!lh.id) {
                const moi = { ...lh, id: idLichTiep++ };
                danhSachLich.push(moi);
                return moi;
              }
              const idx = danhSachLich.findIndex((x) => x.id === lh.id);
              if (idx >= 0) danhSachLich[idx] = { ...lh };
              return lh;
            });
            return Array.isArray(duLieu) ? kq : kq[0];
          }
          if (Array.isArray(duLieu)) {
            const kq = duLieu.map((item) => {
              const moi = { ...item, id: idTiep++ };
              danhSachCa.push(moi);
              return moi;
            });
            return kq;
          }
          if (duLieu.id) {
            const idx = danhSachCa.findIndex((c) => c.id === duLieu.id);
            if (idx >= 0) danhSachCa[idx] = { ...duLieu };
            return duLieu;
          }
          const moi = { ...duLieu, id: idTiep++ };
          danhSachCa.push(moi);
          return moi;
        }),
        delete: vi.fn(async (_entity: unknown, where: { id: number }) => {
          const idx = danhSachCa.findIndex((c) => c.id === where.id);
          if (idx >= 0) danhSachCa.splice(idx, 1);
          return { affected: idx >= 0 ? 1 : 0 };
        }),
      };
      return cb(em);
    }),
  };

  const thoiGian = taoThoiGianGia(cauHinh.gioGiaLap ?? '2026-11-24T09:15:00');
  const svc = new LichLamViecService(
    repoCa as any,
    repoBacSi as any,
    repoLichHen as any,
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

  return { svc, lichHenSvc, danhSachCa, danhSachLich, danhSachThongBao, khoaCalls };
}

describe('LichLamViecService – Quản trị xếp ca', () => {
  it('thêm ca chồng giờ bị từ chối (409); ca liền kề không chồng giờ vẫn tạo được', async () => {
    const { svc, danhSachCa } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:15:00',
      caBanDau: [
        {
          id: 1,
          bacSiId: 1,
          ngay: '2026-11-25',
          gioBatDau: '08:00:00',
          gioKetThuc: '11:30:00',
          thoiLuongPhut: 30,
          trangThai: TrangThaiCa.LAM,
          lyDoNghi: null,
        },
      ],
    });

    // Chồng giờ một phần (11:00 - 13:00 đè lên 08:00 - 11:30) -> 409
    await expect(
      svc.taoCa({
        doctorId: 1,
        date: '2026-11-25',
        startTime: '11:00',
        endTime: '13:00',
        slotMinutes: 30,
      }),
    ).rejects.toThrow(ConflictException);

    // Chồng giờ hoàn toàn (08:30 - 10:30) -> 409
    await expect(
      svc.taoCa({
        doctorId: 1,
        date: '2026-11-25',
        startTime: '08:30',
        endTime: '10:30',
        slotMinutes: 30,
      }),
    ).rejects.toThrow(ConflictException);

    // Ca chiều liền kề (11:30 - 14:00) không chồng -> tạo thành công
    const caChieu = await svc.taoCa({
      doctorId: 1,
      date: '2026-11-25',
      startTime: '11:30',
      endTime: '14:00',
      slotMinutes: 30,
    });
    expect(caChieu).toMatchObject({
      doctorId: 1,
      doctorName: 'Nguyễn Minh Anh',
      specialty: 'Nội tổng quát',
      date: '2026-11-25',
      startTime: '11:30',
      endTime: '14:00',
      slotMinutes: 30,
      status: TrangThaiCa.LAM,
    });
    expect(danhSachCa).toHaveLength(2);
  });

  it('từ chối khi bác sĩ bị khóa, ngày quá khứ, hoặc thời lượng không chia hết', async () => {
    const { svc } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:15:00',
      bacSiMap: {
        1: { id: 1, taiKhoan: { hoTen: 'BS 1', trangThai: TrangThaiTaiKhoan.LOCKED } },
        2: { id: 2, taiKhoan: { hoTen: 'BS 2', trangThai: TrangThaiTaiKhoan.ACTIVE } },
      },
    });

    await expect(
      svc.taoCa({ doctorId: 1, date: '2026-11-25', startTime: '08:00', endTime: '11:30', slotMinutes: 30 }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      svc.taoCa({ doctorId: 2, date: '2026-11-23', startTime: '08:00', endTime: '11:30', slotMinutes: 30 }),
    ).rejects.toThrow('Không thể xếp ca làm việc cho thời gian đã qua.');

    // Hôm nay (2026-11-24) lúc 09:15 mà xếp ca kết thúc trước/bằng 09:15 (07:00 - 09:00) -> 400
    await expect(
      svc.taoCa({ doctorId: 2, date: '2026-11-24', startTime: '07:00', endTime: '09:00', slotMinutes: 30 }),
    ).rejects.toThrow('Không thể xếp ca làm việc cho thời gian đã qua.');

    // 08:00 - 11:20 (200 phút) không chia hết cho 30 -> 400
    await expect(
      svc.taoCa({ doctorId: 2, date: '2026-11-25', startTime: '08:00', endTime: '11:20', slotMinutes: 30 }),
    ).rejects.toThrow(BadRequestException);
  });

  it('copy-week chép cả ca NGHI (thành LAM) và bỏ qua ngày quá khứ; chạy 2 lần không tạo trùng', async () => {
    // Hôm nay là Thứ 3 2026-11-24; sao chép từ tuần 2026-11-23 sang tuần sau 2026-11-30
    const { svc, danhSachCa } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:15:00',
      caBanDau: [
        {
          id: 1,
          bacSiId: 1,
          ngay: '2026-11-23', // Thứ 2
          gioBatDau: '08:00:00',
          gioKetThuc: '11:30:00',
          thoiLuongPhut: 30,
          trangThai: TrangThaiCa.LAM,
          lyDoNghi: null,
        },
        {
          id: 2,
          bacSiId: 1,
          ngay: '2026-11-24', // Thứ 3 - ca nghỉ đột xuất tuần này -> tuần sau vẫn chép thành LAM
          gioBatDau: '08:00:00',
          gioKetThuc: '11:30:00',
          thoiLuongPhut: 30,
          trangThai: TrangThaiCa.NGHI,
          lyDoNghi: 'Nghỉ phép',
        },
        {
          id: 3,
          bacSiId: 2,
          ngay: '2026-11-25', // Thứ 4
          gioBatDau: '13:30:00',
          gioKetThuc: '16:00:00',
          thoiLuongPhut: 30,
          trangThai: TrangThaiCa.LAM,
          lyDoNghi: null,
        },
      ],
    });

    // Lần 1: tạo được 3 ca (id 1 -> 2026-11-30, id 2 -> 2026-12-01 thành LAM, id 3 -> 2026-12-02)
    const lan1 = await svc.saoChepTuan({ fromMonday: '2026-11-23', toMonday: '2026-11-30' });
    expect(lan1).toEqual({ createdCount: 3 });
    expect(danhSachCa).toHaveLength(6);
    const caTuanSau = danhSachCa.filter((c) => c.ngay >= '2026-11-30');
    expect(caTuanSau.every((c) => c.trangThai === TrangThaiCa.LAM && c.lyDoNghi === null)).toBe(true);

    // Lần 2: chạy lại y hệt -> không tạo thêm ca trùng
    const lan2 = await svc.saoChepTuan({ fromMonday: '2026-11-23', toMonday: '2026-11-30' });
    expect(lan2).toEqual({ createdCount: 0 });
    expect(danhSachCa).toHaveLength(6);

    // Không sao chép vào ngày quá khứ (tuần đích 2026-11-16..2026-11-22 đều < 2026-11-24)
    const veQuaKhu = await svc.saoChepTuan({ fromMonday: '2026-11-23', toMonday: '2026-11-16' });
    expect(veQuaKhu).toEqual({ createdCount: 0 });
  });

  it('copy-week tuần nguồn có 1 ca LAM và 1 ca NGHI của 2 bác sĩ: tạo đủ 2 ca LAM mới, lyDoNghi = null', async () => {
    const { svc, danhSachCa } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:15:00',
      caBanDau: [
        {
          id: 1, bacSiId: 1, ngay: '2026-11-25', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM, lyDoNghi: null,
        },
        {
          id: 2, bacSiId: 2, ngay: '2026-11-25', gioBatDau: '13:30:00', gioKetThuc: '16:00:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.NGHI, lyDoNghi: 'Ốm đột xuất',
        },
      ],
    });

    const kq = await svc.saoChepTuan({ fromMonday: '2026-11-23', toMonday: '2026-11-30' });
    expect(kq).toEqual({ createdCount: 2 });
    const caMoi = danhSachCa.filter((c) => c.ngay === '2026-12-02');
    expect(caMoi).toHaveLength(2);
    expect(caMoi.every((c) => c.trangThai === TrangThaiCa.LAM && c.lyDoNghi === null)).toBe(true);
  });

  it('copy-week bỏ qua ca NGHI của bác sĩ bị khóa và bỏ qua ca trùng/chồng với ca NGHI ở tuần đích', async () => {
    const { svc, danhSachCa } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:15:00',
      bacSiMap: {
        1: {
          id: 1,
          taiKhoan: { id: 11, hoTen: 'BS Bị Khóa', trangThai: TrangThaiTaiKhoan.LOCKED },
          chuyenKhoa: { id: 1, tenChuyenKhoa: 'Nội' },
        },
        2: {
          id: 2,
          taiKhoan: { id: 12, hoTen: 'BS Hoạt Động', trangThai: TrangThaiTaiKhoan.ACTIVE },
          chuyenKhoa: { id: 1, tenChuyenKhoa: 'Nội' },
        },
      },
      caBanDau: [
        // Ca NGHI của bác sĩ bị khóa -> không chép
        {
          id: 1, bacSiId: 1, ngay: '2026-11-25', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.NGHI, lyDoNghi: 'Ốm',
        },
        // Ca LAM của bác sĩ 2 nhưng tuần đích (2026-12-02) đã có ca NGHI chồng giờ -> bỏ qua
        {
          id: 2, bacSiId: 2, ngay: '2026-11-25', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM, lyDoNghi: null,
        },
        {
          id: 3, bacSiId: 2, ngay: '2026-12-02', gioBatDau: '09:00:00', gioKetThuc: '11:00:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.NGHI, lyDoNghi: 'Xin nghỉ trước',
        },
      ],
    });

    const kq = await svc.saoChepTuan({ fromMonday: '2026-11-23', toMonday: '2026-11-30' });
    expect(kq).toEqual({ createdCount: 0 });
    expect(danhSachCa).toHaveLength(3);
  });

  it('copy-week từ chối nếu fromMonday hoặc toMonday không phải thứ Hai (400)', async () => {
    const { svc } = taoMoiTruong({ gioGiaLap: '2026-11-24T09:15:00' });

    // 2026-11-24 là thứ Ba
    await expect(
      svc.saoChepTuan({ fromMonday: '2026-11-24', toMonday: '2026-11-30' }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      svc.saoChepTuan({ fromMonday: '2026-11-23', toMonday: '2026-12-01' }),
    ).rejects.toThrow('Ngày đầu tuần phải là thứ Hai.');
  });

  it('copy-week bỏ qua ca của bác sĩ đang bị khóa', async () => {
    const { svc, danhSachCa } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:15:00',
      bacSiMap: {
        1: {
          id: 1,
          taiKhoan: { id: 11, hoTen: 'BS Bị Khóa', trangThai: TrangThaiTaiKhoan.LOCKED },
          chuyenKhoa: { id: 1, tenChuyenKhoa: 'Nội' },
        },
        2: {
          id: 2,
          taiKhoan: { id: 12, hoTen: 'BS Hoạt Động', trangThai: TrangThaiTaiKhoan.ACTIVE },
          chuyenKhoa: { id: 1, tenChuyenKhoa: 'Nội' },
        },
      },
      caBanDau: [
        {
          id: 1, bacSiId: 1, ngay: '2026-11-25', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM, lyDoNghi: null,
        },
        {
          id: 2, bacSiId: 2, ngay: '2026-11-25', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM, lyDoNghi: null,
        },
      ],
    });

    const kq = await svc.saoChepTuan({ fromMonday: '2026-11-23', toMonday: '2026-11-30' });
    expect(kq).toEqual({ createdCount: 1 });
    expect(danhSachCa.filter((c) => c.ngay >= '2026-11-30').map((c) => c.bacSiId)).toEqual([2]);
  });

  it('layDanhSach không truyền from và to thì mặc định chỉ trả các ca trong 30 ngày tới', async () => {
    const { svc } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:15:00',
      caBanDau: [
        // Quá khứ (< 2026-11-24) -> bỏ
        {
          id: 1, bacSiId: 1, ngay: '2026-11-23', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM, lyDoNghi: null,
        },
        // Hôm nay (2026-11-24) -> lấy
        {
          id: 2, bacSiId: 1, ngay: '2026-11-24', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM, lyDoNghi: null,
        },
        // Đúng 30 ngày tới (2026-12-24) -> lấy
        {
          id: 3, bacSiId: 1, ngay: '2026-12-24', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM, lyDoNghi: null,
        },
        // Quá 30 ngày tới (2026-12-25) -> bỏ
        {
          id: 4, bacSiId: 1, ngay: '2026-12-25', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM, lyDoNghi: null,
        },
      ],
    });

    const kq = await svc.layDanhSach();
    expect(kq.map((c) => c.id)).toEqual([2, 3]);
  });

  it('xóa ca đã có lịch bị từ chối (409); ca chỉ có lịch hủy hoặc chưa có lịch thì xóa được', async () => {
    const { svc, danhSachCa } = taoMoiTruong({
      caBanDau: [
        {
          id: 10,
          bacSiId: 1,
          ngay: '2026-11-25',
          gioBatDau: '08:00:00',
          gioKetThuc: '11:30:00',
          thoiLuongPhut: 30,
          trangThai: TrangThaiCa.LAM,
          lyDoNghi: null,
        },
        {
          id: 11,
          bacSiId: 1,
          ngay: '2026-11-25',
          gioBatDau: '13:30:00',
          gioKetThuc: '16:00:00',
          thoiLuongPhut: 30,
          trangThai: TrangThaiCa.LAM,
          lyDoNghi: null,
        },
      ],
      lichBanDau: [
        // Ca sáng (id 10) có 1 lịch DA_DAT lúc 09:00 -> không được xóa
        {
          id: 101,
          bacSiId: 1,
          ngayKham: '2026-11-25',
          gioKham: '09:00:00',
          trangThai: TrangThaiLichHen.DA_DAT,
        },
        // Ca chiều (id 11) chỉ có lịch DA_HUY lúc 14:00 -> vẫn xóa được
        {
          id: 102,
          bacSiId: 1,
          ngayKham: '2026-11-25',
          gioKham: '14:00:00',
          trangThai: TrangThaiLichHen.DA_HUY,
        },
      ],
    });

    await expect(svc.xoaCa(10)).rejects.toThrow(ConflictException);
    await expect(svc.xoaCa(10)).rejects.toThrow(
      'Ca này đã có bệnh nhân đặt. Hãy dùng "Nghỉ đột xuất" để báo bệnh nhân.',
    );

    const kq = await svc.xoaCa(11);
    expect(kq).toEqual({ message: 'Xóa ca làm việc thành công.' });
    expect(danhSachCa.map((c) => c.id)).toEqual([10]);
  });

  it('GET /admin/schedules trả danh sách ca kèm số lịch đang đặt (DA_DAT/DA_DEN)', async () => {
    const { svc } = taoMoiTruong({
      caBanDau: [
        {
          id: 1,
          bacSiId: 1,
          ngay: '2026-11-25',
          gioBatDau: '08:00:00',
          gioKetThuc: '11:30:00',
          thoiLuongPhut: 30,
          trangThai: TrangThaiCa.LAM,
          lyDoNghi: null,
          bacSi: { taiKhoan: { hoTen: 'Nguyễn Minh Anh' }, chuyenKhoa: { tenChuyenKhoa: 'Nội tổng quát' } },
        },
      ],
      lichBanDau: [
        { id: 1, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '08:30:00', trangThai: TrangThaiLichHen.DA_DAT },
        { id: 2, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '09:00:00', trangThai: TrangThaiLichHen.DA_DEN },
        { id: 3, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '09:30:00', trangThai: TrangThaiLichHen.DA_HUY },
        { id: 4, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '14:00:00', trangThai: TrangThaiLichHen.DA_DAT },
      ],
    });

    const kq = await svc.layDanhSach('2026-11-24', '2026-11-26', 1);
    expect(kq).toEqual([
      {
        id: 1,
        doctorId: 1,
        doctorName: 'Nguyễn Minh Anh',
        specialty: 'Nội tổng quát',
        date: '2026-11-25',
        startTime: '08:00',
        endTime: '11:30',
        slotMinutes: 30,
        status: TrangThaiCa.LAM,
        offReason: null,
        bookedCount: 2,
      },
    ]);
  });

  it('off: hủy lịch DA_DAT/DA_DEN ca sáng, giữ ca chiều & DANG_KHAM/DA_KHAM, thông báo & gợi ý bác sĩ khác', async () => {
    const { svc, lichHenSvc, danhSachCa, danhSachLich, danhSachThongBao, khoaCalls } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:15:00',
      caBanDau: [
        {
          id: 1, bacSiId: 1, ngay: '2026-11-25', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM, lyDoNghi: null,
        },
        {
          id: 2, bacSiId: 1, ngay: '2026-11-25', gioBatDau: '13:30:00', gioKetThuc: '16:00:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM, lyDoNghi: null,
        },
        // Bác sĩ 2 cùng chuyên khoa Nội tổng quát còn ca ngày 25/11
        {
          id: 3, bacSiId: 2, ngay: '2026-11-25', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM, lyDoNghi: null,
        },
      ],
      lichBanDau: [
        // 2 lịch DA_DAT / DA_DEN ca sáng (1 có tài khoản, 1 vãng lai) -> bị hủy
        {
          id: 101, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '09:30:00',
          trangThai: TrangThaiLichHen.DA_DAT,
          benhNhan: { id: 100, taiKhoanId: 21, hoTen: 'Nguyễn Văn An', soDienThoai: '0901111222' },
        },
        {
          id: 102, benhNhanId: 101, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '10:00:00',
          trangThai: TrangThaiLichHen.DA_DEN,
          benhNhan: { id: 101, taiKhoanId: null, hoTen: 'Trần Vãng Lai', soDienThoai: '0909888777' },
        },
        // Lịch DANG_KHAM và DA_KHAM trong ca sáng -> phải giữ nguyên
        {
          id: 103, benhNhanId: 102, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '08:30:00',
          trangThai: TrangThaiLichHen.DANG_KHAM,
          benhNhan: { id: 102, taiKhoanId: 22, hoTen: 'Lê Đang Khám', soDienThoai: '0903333444' },
        },
        {
          id: 104, benhNhanId: 103, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '08:00:00',
          trangThai: TrangThaiLichHen.DA_KHAM,
          benhNhan: { id: 103, taiKhoanId: 23, hoTen: 'Phạm Đã Khám', soDienThoai: '0905555666' },
        },
        // Lịch ca chiều -> không bị ảnh hưởng
        {
          id: 105, benhNhanId: 104, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '14:00:00',
          trangThai: TrangThaiLichHen.DA_DAT,
          benhNhan: { id: 104, taiKhoanId: 24, hoTen: 'Hoàng Ca Chiều', soDienThoai: '0907777888' },
        },
      ],
    });

    const kq = await svc.baoNghiCa(1, { reason: 'Ốm đột xuất' });
    expect(kq).toEqual({
      cancelledCount: 2,
      patientsWithoutAccount: [{ fullName: 'Trần Vãng Lai', phone: '0909888777' }],
    });

    // Khóa dòng bác sĩ bằng pessimistic_write trong transaction
    expect(khoaCalls).toContainEqual({
      entity: BacSi,
      options: { where: { id: 1 }, lock: { mode: 'pessimistic_write' } },
    });

    // Ca 1 chuyển sang NGHI, ca 2 vẫn LAM
    expect(danhSachCa[0].trangThai).toBe(TrangThaiCa.NGHI);
    expect(danhSachCa[0].lyDoNghi).toBe('Ốm đột xuất');
    expect(danhSachCa[1].trangThai).toBe(TrangThaiCa.LAM);

    // Kiểm tra từng lịch
    expect(danhSachLich.find((l) => l.id === 101)).toMatchObject({
      trangThai: TrangThaiLichHen.DA_HUY,
      lyDoHuy: 'Bác sĩ nghỉ: Ốm đột xuất',
    });
    expect(danhSachLich.find((l) => l.id === 102)?.trangThai).toBe(TrangThaiLichHen.DA_HUY);
    expect(danhSachLich.find((l) => l.id === 103)?.trangThai).toBe(TrangThaiLichHen.DANG_KHAM);
    expect(danhSachLich.find((l) => l.id === 104)?.trangThai).toBe(TrangThaiLichHen.DA_KHAM);
    expect(danhSachLich.find((l) => l.id === 105)?.trangThai).toBe(TrangThaiLichHen.DA_DAT);

    // Đúng 1 thông báo cho bệnh nhân có tài khoản, có tên bác sĩ gợi ý
    expect(danhSachThongBao).toHaveLength(1);
    expect(danhSachThongBao[0]).toMatchObject({ taiKhoanId: 21, loai: 'BAC_SI_NGHI' });
    expect(danhSachThongBao[0].noiDung).toContain('09:30 ngày 25/11/2026');
    expect(danhSachThongBao[0].noiDung).toContain('Võ Thanh Tùng');

    // Bệnh nhân đặt lại ở bác sĩ 2 thành công; đặt lại khung cũ của bác sĩ 1 bị từ chối vì ca NGHI
    const datLai = await lichHenSvc.datLich({ doctorId: 2, date: '2026-11-25', time: '09:30' }, 21);
    expect(datLai.doctorId).toBe(2);
    await expect(
      lichHenSvc.datLich({ doctorId: 1, date: '2026-11-25', time: '09:30' }, 21),
    ).rejects.toThrow(ConflictException);
  });

  it('off: khi không có bác sĩ cùng chuyên khoa còn lịch thì ghi "Vui lòng chọn ngày khác."', async () => {
    const { svc, danhSachThongBao } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:15:00',
      caBanDau: [
        {
          id: 1, bacSiId: 1, ngay: '2026-11-25', gioBatDau: '08:00:00', gioKetThuc: '11:30:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM, lyDoNghi: null,
        },
      ],
      lichBanDau: [
        {
          id: 1, benhNhanId: 100, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '09:00:00',
          trangThai: TrangThaiLichHen.DA_DAT,
          benhNhan: { id: 100, taiKhoanId: 21, hoTen: 'Nguyễn Văn An', soDienThoai: '0901111222' },
        },
      ],
    });

    await svc.baoNghiCa(1, { reason: 'Công tác' });
    expect(danhSachThongBao[0].noiDung).toContain('Vui lòng chọn ngày khác.');
    expect(danhSachThongBao[0].noiDung).not.toContain('Bác sĩ cùng chuyên khoa');
  });

  it('GET /doctor/schedule: khung đủ 3 người có full: true; bác sĩ A không xem được lịch bác sĩ B', async () => {
    const { svc } = taoMoiTruong({
      gioGiaLap: '2026-11-24T09:15:00',
      caBanDau: [
        // Bác sĩ 1 (tài khoản 11) có ca sáng LAM và ca chiều NGHI
        {
          id: 1, bacSiId: 1, ngay: '2026-11-25', gioBatDau: '08:00:00', gioKetThuc: '09:00:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM, lyDoNghi: null,
        },
        {
          id: 2, bacSiId: 1, ngay: '2026-11-25', gioBatDau: '13:30:00', gioKetThuc: '15:00:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.NGHI, lyDoNghi: 'Họp chuyên môn',
        },
        // Bác sĩ 2 (tài khoản 12) có ca riêng
        {
          id: 3, bacSiId: 2, ngay: '2026-11-25', gioBatDau: '08:00:00', gioKetThuc: '09:00:00',
          thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM, lyDoNghi: null,
        },
      ],
      lichBanDau: [
        // 3 lịch hợp lệ ở 08:00 của bác sĩ 1 + 1 lịch DA_HUY (không tính)
        {
          id: 1, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '08:00:00',
          trangThai: TrangThaiLichHen.DA_DAT, lyDoKham: 'Ho',
          benhNhan: { taiKhoanId: 21, hoTen: 'Bệnh nhân 1', soDienThoai: '0900000001' },
        },
        {
          id: 2, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '08:00:00',
          trangThai: TrangThaiLichHen.DA_DEN, lyDoKham: 'Sốt',
          benhNhan: { taiKhoanId: 22, hoTen: 'Bệnh nhân 2', soDienThoai: '0900000002' },
        },
        {
          id: 3, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '08:00:00',
          trangThai: TrangThaiLichHen.DA_KHAM, lyDoKham: 'Đau đầu',
          benhNhan: { taiKhoanId: 23, hoTen: 'Bệnh nhân 3', soDienThoai: '0900000003' },
        },
        {
          id: 4, bacSiId: 1, ngayKham: '2026-11-25', gioKham: '08:00:00',
          trangThai: TrangThaiLichHen.DA_HUY, lyDoKham: 'Hủy',
          benhNhan: { taiKhoanId: 24, hoTen: 'Đã Hủy', soDienThoai: '0900000004' },
        },
        // Lịch của bác sĩ 2 lúc 08:30
        {
          id: 5, bacSiId: 2, ngayKham: '2026-11-25', gioKham: '08:30:00',
          trangThai: TrangThaiLichHen.DA_DAT, lyDoKham: 'Khám riêng BS 2',
          benhNhan: { taiKhoanId: 25, hoTen: 'Bệnh nhân của BS 2', soDienThoai: '0900000005' },
        },
      ],
    });

    // Bác sĩ 1 (taiKhoanId 11) chỉ thấy lịch của bác sĩ 1
    const lichBs1 = await svc.layLichBacSi(11, '2026-11-25');
    expect(lichBs1.slots).toEqual([
      {
        time: '08:00',
        count: 3,
        capacity: 3,
        full: true,
        patients: [
          { fullName: 'Bệnh nhân 1', reason: 'Ho', status: TrangThaiLichHen.DA_DAT },
          { fullName: 'Bệnh nhân 2', reason: 'Sốt', status: TrangThaiLichHen.DA_DEN },
          { fullName: 'Bệnh nhân 3', reason: 'Đau đầu', status: TrangThaiLichHen.DA_KHAM },
        ],
      },
      { time: '08:30', count: 0, capacity: 3, full: false, patients: [] },
    ]);
    expect(lichBs1.offShifts).toEqual([
      { id: 2, startTime: '13:30', endTime: '15:00', reason: 'Họp chuyên môn' },
    ]);

    // Bác sĩ 2 (taiKhoanId 12) chỉ thấy lịch của bác sĩ 2, không thấy bệnh nhân của bác sĩ 1
    const lichBs2 = await svc.layLichBacSi(12, '2026-11-25');
    expect(lichBs2.slots[0].count).toBe(0);
    expect(lichBs2.slots[1].patients).toEqual([
      { fullName: 'Bệnh nhân của BS 2', reason: 'Khám riêng BS 2', status: TrangThaiLichHen.DA_DAT },
    ]);
  });

  it('chặn xóa ca đã bắt đầu hoặc đã qua, chặn báo nghỉ ca đã kết thúc, chặn xếp ca cho thời gian đã qua', async () => {
    const { svc } = taoMoiTruong({
      gioGiaLap: '2026-11-24T12:00:00',
      caBanDau: [
        // Id 1: ngày quá khứ
        {
          id: 1,
          bacSiId: 1,
          ngay: '2026-11-23',
          gioBatDau: '08:00:00',
          gioKetThuc: '11:30:00',
          thoiLuongPhut: 30,
          trangThai: TrangThaiCa.LAM,
          lyDoNghi: null,
        },
        // Id 2: hôm nay, đã kết thúc (07:00-12:00 lúc 12:00)
        {
          id: 2,
          bacSiId: 1,
          ngay: '2026-11-24',
          gioBatDau: '07:00:00',
          gioKetThuc: '12:00:00',
          thoiLuongPhut: 30,
          trangThai: TrangThaiCa.LAM,
          lyDoNghi: null,
        },
        // Id 3: hôm nay, đang diễn ra (12:00-17:30 lúc 12:00 -> đã bắt đầu nhưng chưa kết thúc)
        {
          id: 3,
          bacSiId: 1,
          ngay: '2026-11-24',
          gioBatDau: '12:00:00',
          gioKetThuc: '17:30:00',
          thoiLuongPhut: 30,
          trangThai: TrangThaiCa.LAM,
          lyDoNghi: null,
        },
        // Id 4: hôm nay, chưa bắt đầu (13:00-17:30 lúc 12:00)
        {
          id: 4,
          bacSiId: 2,
          ngay: '2026-11-24',
          gioBatDau: '13:00:00',
          gioKetThuc: '17:30:00',
          thoiLuongPhut: 30,
          trangThai: TrangThaiCa.LAM,
          lyDoNghi: null,
        },
      ],
    });

    // 1. Xóa ca: chặn ngày quá khứ, chặn ca đã kết thúc, chặn ca đúng giờ bắt đầu (12:00 >= 12:00)
    await expect(svc.xoaCa(1)).rejects.toThrow('Không thể xóa ca làm việc đã bắt đầu hoặc đã qua.');
    await expect(svc.xoaCa(2)).rejects.toThrow('Không thể xóa ca làm việc đã bắt đầu hoặc đã qua.');
    await expect(svc.xoaCa(3)).rejects.toThrow('Không thể xóa ca làm việc đã bắt đầu hoặc đã qua.');
    // Ca chưa bắt đầu vẫn xóa được
    await expect(svc.xoaCa(4)).resolves.toEqual({ message: 'Xóa ca làm việc thành công.' });

    // 2. Báo nghỉ đột xuất: chặn ngày quá khứ và ca đã kết thúc (12:00 >= 12:00)
    await expect(svc.baoNghiCa(1, { reason: 'Ốm' })).rejects.toThrow(
      'Không thể báo nghỉ đột xuất cho ca làm việc đã kết thúc.',
    );
    await expect(svc.baoNghiCa(2, { reason: 'Ốm' })).rejects.toThrow(
      'Không thể báo nghỉ đột xuất cho ca làm việc đã kết thúc.',
    );
    // Ca đang diễn ra (12:00-17:30) vẫn báo nghỉ được
    await expect(svc.baoNghiCa(3, { reason: 'Công tác đột xuất' })).resolves.toEqual({
      cancelledCount: 0,
      patientsWithoutAccount: [],
    });

    // 3. Thêm ca: chặn ngày quá khứ và ca hôm nay có giờ kết thúc <= 12:00
    await expect(
      svc.taoCa({ doctorId: 2, date: '2026-11-23', startTime: '08:00', endTime: '11:30', slotMinutes: 30 }),
    ).rejects.toThrow('Không thể xếp ca làm việc cho thời gian đã qua.');
    await expect(
      svc.taoCa({ doctorId: 2, date: '2026-11-24', startTime: '07:00', endTime: '12:00', slotMinutes: 30 }),
    ).rejects.toThrow('Không thể xếp ca làm việc cho thời gian đã qua.');
    // Ca hôm nay có giờ kết thúc > 12:00 (13:00-17:30) vẫn xếp được
    const caMoi = await svc.taoCa({
      doctorId: 2,
      date: '2026-11-24',
      startTime: '13:00',
      endTime: '17:30',
      slotMinutes: 30,
    });
    expect(caMoi.date).toBe('2026-11-24');
    expect(caMoi.startTime).toBe('13:00');
  });
});
