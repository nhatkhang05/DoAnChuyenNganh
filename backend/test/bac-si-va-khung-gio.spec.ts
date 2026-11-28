/**
 * Test Vitest cho ThoiGianService, ChuyenKhoaService, BacSiService và LichHenService (GET).
 */
import { describe, it, expect, vi } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { ThoiGianService } from '../src/dung-chung/thoi-gian.service.js';
import { ChuyenKhoaService } from '../src/chuyen-khoa/chuyen-khoa.service.js';
import { BacSiService } from '../src/bac-si/bac-si.service.js';
import { LichHenService } from '../src/lich-hen/lich-hen.service.js';
import { TrangThaiCa } from '../src/lich-lam-viec/lich-lam-viec.entity.js';
import { LoaiDat, TrangThaiLichHen } from '../src/lich-hen/lich-hen.entity.js';
import { TrangThaiTaiKhoan } from '../src/tai-khoan/tai-khoan.entity.js';

function taoThoiGianGia(moc: string) {
  const config = { get: vi.fn().mockReturnValue(moc) } as unknown as ConfigService;
  return new ThoiGianService(config);
}

describe('ThoiGianService', () => {
  it('trả đúng giờ giả lập từ GIO_GIA_LAP', () => {
    const svc = taoThoiGianGia('2026-11-24T09:15:00');
    expect(svc.homNay()).toBe('2026-11-24');
    expect(svc.gioHienTai()).toBe('09:15');
  });

  it('không có GIO_GIA_LAP thì trả giờ thật', () => {
    const truoc = Date.now();
    const svc = taoThoiGianGia('');
    const sau = Date.now();
    const kq = svc.bayGio().getTime();
    expect(kq).toBeGreaterThanOrEqual(truoc);
    expect(kq).toBeLessThanOrEqual(sau);
  });
});

describe('ChuyenKhoaService', () => {
  it('chỉ lấy chuyên khoa đang hoạt động', async () => {
    const findMock = vi.fn().mockResolvedValue([
      { id: 1, tenChuyenKhoa: 'Nội tổng quát', hoatDong: true },
      { id: 2, tenChuyenKhoa: 'Nhi', hoatDong: true },
    ]);
    const svc = new ChuyenKhoaService({ find: findMock } as any);
    const kq = await svc.layDanhSachHoatDong();
    expect(findMock).toHaveBeenCalledWith({ where: { hoatDong: true }, order: { id: 'ASC' } });
    expect(kq).toEqual([
      { id: 1, name: 'Nội tổng quát' },
      { id: 2, name: 'Nhi' },
    ]);
  });
});

describe('BacSiService (GET)', () => {
  const dsBacSiMau = [
    {
      id: 1,
      giaKham: 50000,
      hocVi: 'ThS.BS',
      chucVu: 'Trưởng khoa',
      theManh: 'Nội tổng quát',
      soNamKinhNghiem: 12,
      gioiThieu: 'Giới thiệu 1',
      taiKhoan: { hoTen: 'Nguyễn Minh Anh', trangThai: TrangThaiTaiKhoan.ACTIVE },
      chuyenKhoa: { id: 1, tenChuyenKhoa: 'Nội tổng quát' },
    },
    {
      id: 2,
      giaKham: 60000,
      hocVi: 'BS CKI',
      chucVu: 'Bác sĩ điều trị',
      theManh: 'Tim mạch',
      soNamKinhNghiem: 7,
      gioiThieu: 'Giới thiệu 2',
      taiKhoan: { hoTen: 'Võ Thanh Tùng', trangThai: TrangThaiTaiKhoan.ACTIVE },
      chuyenKhoa: { id: 1, tenChuyenKhoa: 'Nội tổng quát' },
    },
  ];

  function taoBacSiService(override: {
    bacSiList?: unknown[];
    bacSiOne?: unknown;
    caList?: unknown[];
    lichList?: unknown[];
    gioGiaLap?: string;
  }) {
    const qb = {
      innerJoinAndSelect: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      andWhere: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockReturnThis(),
      getMany: vi.fn().mockResolvedValue(override.bacSiList ?? dsBacSiMau),
    };
    const repoBacSi = {
      createQueryBuilder: vi.fn().mockReturnValue(qb),
      findOne: vi.fn().mockResolvedValue(override.bacSiOne ?? dsBacSiMau[0]),
    };
    const repoCa = { find: vi.fn().mockResolvedValue(override.caList ?? []) };
    const repoLich = { find: vi.fn().mockResolvedValue(override.lichList ?? []) };
    const thoiGian = taoThoiGianGia(override.gioGiaLap ?? '2026-11-24T09:15:00');
    return new BacSiService(repoBacSi as any, repoCa as any, repoLich as any, thoiGian);
  }

  it('GET /doctors?date= trả hasShift: false cho bác sĩ không có ca', async () => {
    // Giờ giả lập 09:15 => chỉ khung từ 09:45 trở đi (cụ thể là 10:00) mới đặt được
    const svc = taoBacSiService({
      caList: [
        { bacSiId: 1, ngay: '2026-11-24', gioBatDau: '09:00:00', gioKetThuc: '10:30:00', thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM },
      ],
      lichList: [
        { bacSiId: 1, ngayKham: '2026-11-24', gioKham: '10:00:00', trangThai: TrangThaiLichHen.DA_DAT },
      ],
    });

    const kq = await svc.layDanhSach(undefined, '2026-11-24');
    expect(kq).toHaveLength(2);
    expect(kq[0]).toMatchObject({ id: 1, fullName: 'Nguyễn Minh Anh', hasShift: true, freeSpots: 2 });
    expect(kq[1]).toMatchObject({ id: 2, fullName: 'Võ Thanh Tùng', hasShift: false, freeSpots: 0 });
  });

  it('GET /doctors/:id/slots tính remaining, full, bookable đúng quy tắc 30 phút và sức chứa 3', async () => {
    const svc = taoBacSiService({
      gioGiaLap: '2026-11-24T09:15:00',
      caList: [
        { bacSiId: 1, ngay: '2026-11-24', gioBatDau: '09:00:00', gioKetThuc: '11:00:00', thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM },
      ],
      lichList: [
        // 10:00 có 3 lịch (full) + 1 lịch DA_HUY (không tính)
        { bacSiId: 1, ngayKham: '2026-11-24', gioKham: '10:00:00', trangThai: TrangThaiLichHen.DA_DAT },
        { bacSiId: 1, ngayKham: '2026-11-24', gioKham: '10:00:00', trangThai: TrangThaiLichHen.DA_DEN },
        { bacSiId: 1, ngayKham: '2026-11-24', gioKham: '10:00:00', trangThai: TrangThaiLichHen.DA_KHAM },
        { bacSiId: 1, ngayKham: '2026-11-24', gioKham: '10:00:00', trangThai: TrangThaiLichHen.DA_HUY },
        // 10:30 có 1 lịch KHONG_DEN (không tính) + 1 lịch DA_DAT => còn 2
        { bacSiId: 1, ngayKham: '2026-11-24', gioKham: '10:30:00', trangThai: TrangThaiLichHen.KHONG_DEN },
        { bacSiId: 1, ngayKham: '2026-11-24', gioKham: '10:30:00', trangThai: TrangThaiLichHen.DA_DAT },
      ],
    });

    const kq = await svc.layKhungGio(1, '2026-11-24');
    expect(kq.hasShift).toBe(true);
    expect(kq.slots).toEqual([
      { time: '09:00', remaining: 3, full: false, bookable: false },
      { time: '09:30', remaining: 3, full: false, bookable: false },
      { time: '10:00', remaining: 0, full: true, bookable: false },
      { time: '10:30', remaining: 2, full: false, bookable: true },
    ]);
  });

  it('GET /doctors/:id/slots ngày không có ca trả mảng rỗng và hasShift: false', async () => {
    const svc = taoBacSiService({ caList: [] });
    const kq = await svc.layKhungGio(1, '2026-11-25');
    expect(kq).toEqual({ doctorId: 1, date: '2026-11-25', hasShift: false, slots: [] });
  });
});

describe('LichHenService (GET /appointments/mine)', () => {
  it('trả về lịch sử kèm bác sĩ, chuyên khoa, lý do hủy, đơn thuốc và hóa đơn', async () => {
    const repoBN = { findOneBy: vi.fn().mockResolvedValue({ id: 9 }) };
    const repoLH = {
      find: vi.fn().mockResolvedValue([
        {
          id: 101,
          bacSiId: 1,
          ngayKham: '2026-11-20',
          gioKham: '08:30:00',
          trangThai: TrangThaiLichHen.DA_HUY,
          soThuTu: null,
          loaiDat: LoaiDat.ONLINE,
          lyDoKham: 'Đau đầu',
          lyDoHuy: 'Bác sĩ nghỉ đột xuất',
          bacSi: { taiKhoan: { hoTen: 'Nguyễn Minh Anh' }, chuyenKhoa: { tenChuyenKhoa: 'Nội tổng quát' } },
          phieuKham: null,
        },
      ]),
    };

    const svc = new LichHenService(
      repoLH as any,
      repoBN as any,
      {} as any,
      {} as any,
      taoThoiGianGia('2026-11-24T09:15:00'),
      {} as any,
    );
    const kq = await svc.layLichCuaToi(5);
    expect(kq).toHaveLength(1);
    expect(kq[0]).toMatchObject({
      id: 101,
      doctorName: 'Nguyễn Minh Anh',
      specialty: 'Nội tổng quát',
      time: '08:30',
      status: TrangThaiLichHen.DA_HUY,
      cancelReason: 'Bác sĩ nghỉ đột xuất',
      exam: null,
      prescription: null,
      invoice: null,
    });
  });
});
  