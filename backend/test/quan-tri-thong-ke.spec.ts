/**
 * Test Vitest cho thống kê quản trị GET /admin/stats (bước 07b).
 * Không cần MySQL – dùng repository giả.
 * Chạy: cd backend && npx vitest run test/quan-tri-thong-ke.spec.ts
 */
import { describe, it, expect, vi } from 'vitest';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { QuanTriThongKeService } from '../src/quan-tri/quan-tri-thong-ke.service.js';
import { QuanTriThongKeController } from '../src/quan-tri/quan-tri-thong-ke.controller.js';
import { RolesGuard } from '../src/auth/roles.guard.js';
import { TrangThaiHoaDon } from '../src/hoa-don/hoa-don.entity.js';
import { TrangThaiLichHen } from '../src/lich-hen/lich-hen.entity.js';
import { TrangThaiDonThuoc } from '../src/don-thuoc/don-thuoc.entity.js';
import { TrangThaiTaiKhoan } from '../src/tai-khoan/tai-khoan.entity.js';
import { ThoiGianService } from '../src/dung-chung/thoi-gian.service.js';

interface HoaDonGia {
  id: number;
  tongTien: number | string;
  trangThai: TrangThaiHoaDon;
  ngayThanhToan: Date | null;
  phieuKham?: { lichHen?: { bacSiId: number } };
}

interface LichGia {
  id: number;
  bacSiId: number;
  ngayKham: string;
  trangThai: TrangThaiLichHen;
}

interface DonGia {
  id: number;
  trangThai: TrangThaiDonThuoc;
  ngayGiao: Date | null;
}

interface BacSiGia {
  id: number;
  taiKhoan: { hoTen: string; trangThai: TrangThaiTaiKhoan };
}

function taoMoiTruong(duLieu: {
  homNay?: string;
  hoaDons?: HoaDonGia[];
  lichHens?: LichGia[];
  donThuocs?: DonGia[];
  bacSis?: BacSiGia[];
} = {}) {
  const thoiGian = {
    homNay: vi.fn(() => duLieu.homNay ?? '2026-11-30'),
  } as unknown as ThoiGianService;

  const repoHoaDon = { find: vi.fn(async () => duLieu.hoaDons ?? []) };
  const repoLichHen = { find: vi.fn(async () => duLieu.lichHens ?? []) };
  const repoDonThuoc = { find: vi.fn(async () => duLieu.donThuocs ?? []) };
  const repoBacSi = { find: vi.fn(async () => duLieu.bacSis ?? []) };

  const svc = new QuanTriThongKeService(
    repoHoaDon as never,
    repoLichHen as never,
    repoDonThuoc as never,
    repoBacSi as never,
    thoiGian,
  );
  return { svc };
}

describe('QuanTriThongKeService (07b)', () => {
  it('tách biệt doanh thu today/week/month, bỏ qua hóa đơn chưa thu, ép tiền sang number', async () => {
    const bacSis: BacSiGia[] = [
      { id: 1, taiKhoan: { hoTen: 'Nguyễn Văn An', trangThai: TrangThaiTaiKhoan.ACTIVE } },
      { id: 2, taiKhoan: { hoTen: 'Trần Thị Bình', trangThai: TrangThaiTaiKhoan.ACTIVE } },
      // Bác sĩ đã khóa nhưng có 1 lượt khám -> vẫn hiện trong byDoctor
      { id: 3, taiKhoan: { hoTen: 'Lê Văn Cũ', trangThai: TrangThaiTaiKhoan.LOCKED } },
      // Bác sĩ đã khóa và không có lượt/doanh thu -> không hiện
      { id: 4, taiKhoan: { hoTen: 'Phạm Nghỉ', trangThai: TrangThaiTaiKhoan.LOCKED } },
    ];

    const hoaDons: HoaDonGia[] = [
      // Hôm nay (2026-11-30, T2) - bác sĩ 1 (tiền trả kiểu chuỗi từ DB)
      {
        id: 1, tongTien: '200000', trangThai: TrangThaiHoaDon.DA_THANH_TOAN,
        ngayThanhToan: new Date(2026, 10, 30, 9, 30, 0),
        phieuKham: { lichHen: { bacSiId: 1 } },
      },
      // Hôm nay chưa thu -> KHÔNG được tính
      {
        id: 2, tongTien: 999000, trangThai: TrangThaiHoaDon.CHO_THANH_TOAN,
        ngayThanhToan: null,
        phieuKham: { lichHen: { bacSiId: 2 } },
      },
      // Hôm qua (2026-11-29, CN) - không vào today, vào week & month
      {
        id: 3, tongTien: '150000', trangThai: TrangThaiHoaDon.DA_THANH_TOAN,
        ngayThanhToan: new Date(2026, 10, 29, 14, 0, 0),
        phieuKham: { lichHen: { bacSiId: 3 } },
      },
      // Đầu tháng (2026-11-05, Tuần 1) - chỉ vào month
      {
        id: 4, tongTien: 500000, trangThai: TrangThaiHoaDon.DA_THANH_TOAN,
        ngayThanhToan: new Date(2026, 10, 5, 10, 0, 0),
        phieuKham: { lichHen: { bacSiId: 1 } },
      },
    ];

    const lichHens: LichGia[] = [
      { id: 1, bacSiId: 1, ngayKham: '2026-11-30', trangThai: TrangThaiLichHen.DA_KHAM },
      { id: 2, bacSiId: 1, ngayKham: '2026-11-30', trangThai: TrangThaiLichHen.DA_DEN },
      { id: 3, bacSiId: 2, ngayKham: '2026-11-30', trangThai: TrangThaiLichHen.DANG_KHAM },
      { id: 4, bacSiId: 2, ngayKham: '2026-11-30', trangThai: TrangThaiLichHen.DA_DAT },
      { id: 5, bacSiId: 2, ngayKham: '2026-11-30', trangThai: TrangThaiLichHen.DA_HUY },
      { id: 6, bacSiId: 3, ngayKham: '2026-11-30', trangThai: TrangThaiLichHen.KHONG_DEN },
      { id: 7, bacSiId: 3, ngayKham: '2026-11-29', trangThai: TrangThaiLichHen.DA_KHAM },
    ];

    const donThuocs: DonGia[] = [
      { id: 1, trangThai: TrangThaiDonThuoc.DA_GIAO, ngayGiao: new Date(2026, 10, 30, 11, 0, 0) },
      { id: 2, trangThai: TrangThaiDonThuoc.DA_GIAO, ngayGiao: new Date(2026, 10, 29, 16, 0, 0) },
      { id: 3, trangThai: TrangThaiDonThuoc.DA_TINH_TIEN, ngayGiao: null },
    ];

    const { svc } = taoMoiTruong({
      homNay: '2026-11-30',
      hoaDons,
      lichHens,
      donThuocs,
      bacSis,
    });

    // 1. today
    const todayStats = await svc.layThongKe('today');
    expect(todayStats.from).toBe('2026-11-30');
    expect(todayStats.to).toBe('2026-11-30');
    expect(todayStats.revenue).toBe(200000);
    expect(typeof todayStats.revenue).toBe('number');
    expect(todayStats.cards).toEqual({ booked: 5, done: 1, delivered: 1 });
    expect(todayStats.status).toEqual({
      done: 1,
      waiting: 2,
      booked: 1,
      cancelled: 1,
      noShow: 1,
    });
    // Bác sĩ 1 có 1 lượt, bác sĩ 2 (active) 0 lượt vẫn có mặt; bác sĩ 3 & 4 bị khóa 0 lượt hôm nay đều ẩn
    expect(todayStats.byDoctor).toEqual([
      { doctorId: 1, doctorName: 'Nguyễn Văn An', visits: 1, revenue: 200000 },
      { doctorId: 2, doctorName: 'Trần Thị Bình', visits: 0, revenue: 0 },
    ]);
    expect(todayStats.bars).toEqual([
      { label: 'An', value: 200000 },
      { label: 'Bình', value: 0 },
    ]);

    // 2. week (2026-11-24 .. 2026-11-30): luôn đủ 7 cột
    const weekStats = await svc.layThongKe('week');
    expect(weekStats.from).toBe('2026-11-24');
    expect(weekStats.revenue).toBe(350000);
    expect(weekStats.cards).toEqual({ booked: 6, done: 2, delivered: 2 });
    expect(weekStats.bars).toEqual([
      { label: 'T3', value: 0 },
      { label: 'T4', value: 0 },
      { label: 'T5', value: 0 },
      { label: 'T6', value: 0 },
      { label: 'T7', value: 0 },
      { label: 'CN', value: 150000 },
      { label: 'T2', value: 200000 },
    ]);
    // Bác sĩ 3 bị khóa nhưng có 1 lượt trong tuần -> xuất hiện trong byDoctor (cùng 1 lượt, Lê Văn Cũ đứng trước Nguyễn Văn An theo tên)
    expect(weekStats.byDoctor.map((d) => d.doctorId)).toEqual([3, 1, 2]);
    expect(weekStats.byDoctor[0]).toEqual({
      doctorId: 3,
      doctorName: 'Lê Văn Cũ',
      visits: 1,
      revenue: 150000,
    });

    // 3. month (2026-11-01 .. 2026-11-30): đủ 4 tuần
    const monthStats = await svc.layThongKe('month');
    expect(monthStats.revenue).toBe(850000);
    expect(monthStats.bars).toEqual([
      { label: 'Tuần 1', value: 500000 },
      { label: 'Tuần 2', value: 0 },
      { label: 'Tuần 3', value: 0 },
      { label: 'Tuần 4', value: 350000 },
    ]);
  });

  it('không có dữ liệu vẫn trả toàn số 0 và đủ cột biểu đồ', async () => {
    const { svc } = taoMoiTruong({
      homNay: '2026-11-30',
      bacSis: [{ id: 1, taiKhoan: { hoTen: 'BS A', trangThai: TrangThaiTaiKhoan.ACTIVE } }],
    });

    const weekEmpty = await svc.layThongKe('week');
    expect(weekEmpty.revenue).toBe(0);
    expect(weekEmpty.cards).toEqual({ booked: 0, done: 0, delivered: 0 });
    expect(weekEmpty.status).toEqual({ done: 0, waiting: 0, booked: 0, cancelled: 0, noShow: 0 });
    expect(weekEmpty.bars).toHaveLength(7);
    expect(weekEmpty.bars.every((b) => b.value === 0)).toBe(true);
    expect(weekEmpty.byDoctor).toEqual([{ doctorId: 1, doctorName: 'BS A', visits: 0, revenue: 0 }]);
  });

  it('range sai bị 400 và sai vai trò bị 403', async () => {
    const { svc } = taoMoiTruong();
    await expect(svc.layThongKe('quarter')).rejects.toThrow(BadRequestException);
    await expect(svc.layThongKe('quarter')).rejects.toThrow('Khoảng thống kê không hợp lệ.');

    const guard = new RolesGuard(new Reflector());
    const handler = Object.getOwnPropertyDescriptor(
      QuanTriThongKeController.prototype,
      'layThongKe',
    )?.value;
    const taoCtx = (role?: string) =>
      ({
        getHandler: () => handler,
        getClass: () => QuanTriThongKeController,
        switchToHttp: () => ({
          getRequest: () => ({ user: role ? { id: 1, role } : undefined }),
        }),
      }) as never;

    expect(() => guard.canActivate(taoCtx('THU_NGAN'))).toThrow(ForbiddenException);
    expect(guard.canActivate(taoCtx('ADMIN'))).toBe(true);
  });
});
