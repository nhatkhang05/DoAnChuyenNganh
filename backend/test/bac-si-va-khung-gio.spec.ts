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
    expect(kq).toEqual({ doctorId: 1, date: '2026-11-25', bookingOpen: true, hasShift: false, slots: [] });
  });

  it('ngày tuần sau chưa mở đặt: GET /doctors/:id/slots trả bookingOpen: false, mọi khung bookable: false; freeSpots = 0', async () => {
    // Hôm nay thứ Ba 2026-11-24 -> ngày xa nhất là Chủ nhật 2026-11-29; thứ Hai 2026-11-30 chưa mở
    const svc = taoBacSiService({
      gioGiaLap: '2026-11-24T09:15:00',
      caList: [
        { bacSiId: 1, ngay: '2026-11-30', gioBatDau: '08:00:00', gioKetThuc: '09:30:00', thoiLuongPhut: 30, trangThai: TrangThaiCa.LAM },
      ],
      lichList: [],
    });

    const slotsKq = await svc.layKhungGio(1, '2026-11-30');
    expect(slotsKq.bookingOpen).toBe(false);
    expect(slotsKq.hasShift).toBe(true);
    expect(slotsKq.slots.every((s) => s.bookable === false)).toBe(true);

    const dsKq = await svc.layDanhSach(undefined, '2026-11-30');
    expect(dsKq[0]).toMatchObject({ id: 1, hasShift: true, freeSpots: 0 });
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

  it('ép kiểu Number cho toàn bộ trường tiền và số lượng khi DB trả string', async () => {
    const repoBN = { findOneBy: vi.fn().mockResolvedValue({ id: 9 }) };
    const repoLH = {
      find: vi.fn().mockResolvedValue([
        {
          id: 102,
          bacSiId: 1,
          ngayKham: '2026-11-21',
          gioKham: '09:00:00',
          trangThai: TrangThaiLichHen.DA_KHAM,
          soThuTu: 1,
          loaiDat: LoaiDat.ONLINE,
          lyDoKham: 'Ho',
          lyDoHuy: null,
          bacSi: { taiKhoan: { hoTen: 'Nguyễn Minh Anh' }, chuyenKhoa: { tenChuyenKhoa: 'Nội tổng quát' } },
          phieuKham: {
            trieuChung: 'Ho',
            chanDoan: 'Viêm họng',
            ketQuaKham: null,
            ngayTaiKham: null,
            donThuoc: {
              id: 11,
              trangThai: 'DA_TINH_TIEN',
              tongTienThuoc: '15000',
              danhSachChiTiet: [
                {
                  thuocId: 2,
                  soLuong: '5',
                  donGia: '3000',
                  cachDung: 'Sáng 1',
                  thuoc: { tenThuoc: 'Amoxicillin 500mg', donVi: 'viên' },
                },
              ],
            },
            hoaDon: {
              id: 21,
              trangThai: 'CHO_THANH_TOAN',
              tienKham: '50000',
              tienThuoc: '15000',
              tongTien: '65000',
              hinhThucThanhToan: 'TIEN_MAT',
              ngayThanhToan: null,
            },
          },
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
    expect(kq[0].prescription).toMatchObject({
      status: 'waitingPay',
      totalFee: 15000,
      items: [{ qty: 5, unitPrice: 3000 }],
    });
    expect(typeof kq[0].prescription!.totalFee).toBe('number');
    expect(typeof kq[0].prescription!.items[0].qty).toBe('number');
    expect(typeof kq[0].prescription!.items[0].unitPrice).toBe('number');

    expect(kq[0].invoice).toMatchObject({
      visitFee: 50000,
      drugFee: 15000,
      totalFee: 65000,
    });
    expect(typeof kq[0].invoice!.visitFee).toBe('number');
    expect(typeof kq[0].invoice!.drugFee).toBe('number');
    expect(typeof kq[0].invoice!.totalFee).toBe('number');
  });

  it('trả trạng thái đơn thuốc suy ra và drugFee null khi chờ tính, 0 khi không có đơn', async () => {
    const repoBN = { findOneBy: vi.fn().mockResolvedValue({ id: 9 }) };
    const repoLH = {
      find: vi.fn().mockResolvedValue([
        {
          id: 103,
          bacSiId: 1,
          ngayKham: '2026-11-22',
          gioKham: '08:00:00',
          trangThai: TrangThaiLichHen.DA_KHAM,
          soThuTu: 1,
          loaiDat: LoaiDat.ONLINE,
          lyDoKham: null,
          lyDoHuy: null,
          bacSi: { taiKhoan: { hoTen: 'Nguyễn Minh Anh' }, chuyenKhoa: { tenChuyenKhoa: 'Nội tổng quát' } },
          phieuKham: {
            trieuChung: 'Sốt',
            chanDoan: 'Cảm',
            ketQuaKham: null,
            ngayTaiKham: null,
            donThuoc: { id: 12, trangThai: 'CHO_XU_LY', tongTienThuoc: 0, danhSachChiTiet: [] },
            hoaDon: {
              id: 22,
              trangThai: 'CHO_THANH_TOAN',
              tienKham: '50000',
              tienThuoc: 0,
              tongTien: '50000',
              hinhThucThanhToan: 'TIEN_MAT',
              ngayThanhToan: null,
            },
          },
        },
        {
          id: 104,
          bacSiId: 1,
          ngayKham: '2026-11-21',
          gioKham: '09:30:00',
          trangThai: TrangThaiLichHen.DA_KHAM,
          soThuTu: 2,
          loaiDat: LoaiDat.ONLINE,
          lyDoKham: null,
          lyDoHuy: null,
          bacSi: { taiKhoan: { hoTen: 'Nguyễn Minh Anh' }, chuyenKhoa: { tenChuyenKhoa: 'Nội tổng quát' } },
          phieuKham: {
            trieuChung: 'Khám tổng quát',
            chanDoan: 'Bình thường',
            ketQuaKham: null,
            ngayTaiKham: null,
            donThuoc: null,
            hoaDon: {
              id: 23,
              trangThai: 'DA_THANH_TOAN',
              tienKham: '50000',
              tienThuoc: '0',
              tongTien: '50000',
              hinhThucThanhToan: 'TIEN_MAT',
              ngayThanhToan: new Date(2026, 10, 21, 10, 0),
            },
          },
        },
        {
          id: 105,
          bacSiId: 1,
          ngayKham: '2026-11-20',
          gioKham: '10:00:00',
          trangThai: TrangThaiLichHen.DA_KHAM,
          soThuTu: 3,
          loaiDat: LoaiDat.ONLINE,
          lyDoKham: null,
          lyDoHuy: null,
          bacSi: { taiKhoan: { hoTen: 'Nguyễn Minh Anh' }, chuyenKhoa: { tenChuyenKhoa: 'Nội tổng quát' } },
          phieuKham: {
            trieuChung: 'Ho',
            chanDoan: 'Viêm họng',
            ketQuaKham: null,
            ngayTaiKham: null,
            donThuoc: { id: 13, trangThai: 'DA_TINH_TIEN', tongTienThuoc: '20000', danhSachChiTiet: [] },
            hoaDon: {
              id: 24,
              trangThai: 'DA_THANH_TOAN',
              tienKham: '50000',
              tienThuoc: '20000',
              tongTien: '70000',
              hinhThucThanhToan: 'TIEN_MAT',
              ngayThanhToan: new Date(2026, 10, 20, 10, 30),
            },
          },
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
    expect(kq).toHaveLength(3);
    expect(kq[0].prescription!.status).toBe('new');
    expect(kq[0].invoice!.drugFee).toBeNull();
    expect(kq[0].invoice!.totalFee).toBeNull();

    expect(kq[1].prescription).toBeNull();
    expect(kq[1].invoice!.drugFee).toBe(0);
    expect(kq[1].invoice!.totalFee).toBe(50000);

    expect(kq[2].prescription!.status).toBe('paid');
  });
});
  