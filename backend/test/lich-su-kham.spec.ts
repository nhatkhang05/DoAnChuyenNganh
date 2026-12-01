/**
 * Test Vitest cho GET /appointments/history (LichHenService.layLichSuKham).
 * Kiểm tra bệnh nhân chỉ thấy lịch DA_KHAM của chính mình, drugFee null khi chờ tính, mới nhất trước, mine giữ nguyên.
 */
import { describe, it, expect, vi } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { LichHenService } from '../src/lich-hen/lich-hen.service.js';
import { ThoiGianService } from '../src/dung-chung/thoi-gian.service.js';
import { LoaiDat, TrangThaiLichHen } from '../src/lich-hen/lich-hen.entity.js';
import { TrangThaiDonThuoc } from '../src/don-thuoc/don-thuoc.entity.js';
import { HinhThucThanhToan, TrangThaiHoaDon } from '../src/hoa-don/hoa-don.entity.js';

function taoService() {
  const thoiGian = new ThoiGianService({
    get: vi.fn().mockReturnValue('2026-11-24T10:00:00'),
  } as unknown as ConfigService);

  const benhNhanMap: Record<number, { id: number; taiKhoanId: number }> = {
    10: { id: 100, taiKhoanId: 10 },
    20: { id: 200, taiKhoanId: 20 },
  };

  const danhSachLich = [
    // Lịch cũ hơn (20/11) của BN 100, đã khám xong, đã thu tiền và giao thuốc
    {
      id: 1,
      benhNhanId: 100,
      bacSiId: 1,
      ngayKham: '2026-11-20',
      gioKham: '08:30:00',
      trangThai: TrangThaiLichHen.DA_KHAM,
      soThuTu: 1,
      loaiDat: LoaiDat.ONLINE,
      lyDoKham: 'Ho',
      lyDoHuy: null,
      bacSi: { taiKhoan: { hoTen: 'Nguyễn Minh Anh' }, chuyenKhoa: { tenChuyenKhoa: 'Nội tổng quát' } },
      phieuKham: {
        trieuChung: 'Ho khan',
        chanDoan: 'Viêm họng',
        ketQuaKham: null,
        ngayTaiKham: '2026-11-27',
        donThuoc: {
          id: 11,
          trangThai: TrangThaiDonThuoc.DA_GIAO,
          tongTienThuoc: '15000' as any,
          danhSachChiTiet: [
            { thuocId: 1, soLuong: 5, cachDung: 'Sáng 1', donGia: 3000, thuoc: { tenThuoc: 'Amoxicillin 500mg', donVi: 'viên' } },
          ],
        },
        hoaDon: {
          id: 21,
          trangThai: TrangThaiHoaDon.DA_THANH_TOAN,
          tienKham: '50000' as any,
          tienThuoc: '15000' as any,
          tongTien: '65000' as any,
          hinhThucThanhToan: HinhThucThanhToan.TIEN_MAT,
          ngayThanhToan: new Date(2026, 10, 20, 9, 15),
        },
      },
    },
    // Lịch mới hơn (24/11) của BN 100, đã khám xong, đơn thuốc CHO_XU_LY -> drugFee = null, total = null
    {
      id: 2,
      benhNhanId: 100,
      bacSiId: 2,
      ngayKham: '2026-11-24',
      gioKham: '09:00:00',
      trangThai: TrangThaiLichHen.DA_KHAM,
      soThuTu: 2,
      loaiDat: LoaiDat.ONLINE,
      lyDoKham: 'Sốt',
      lyDoHuy: null,
      bacSi: { taiKhoan: { hoTen: 'Võ Thanh Tùng' }, chuyenKhoa: { tenChuyenKhoa: 'Nội tổng quát' } },
      phieuKham: {
        trieuChung: 'Sốt nhẹ',
        chanDoan: 'Cảm cúm',
        ketQuaKham: null,
        ngayTaiKham: null,
        donThuoc: {
          id: 12,
          trangThai: TrangThaiDonThuoc.CHO_XU_LY,
          tongTienThuoc: 0,
          danhSachChiTiet: [
            { thuocId: 2, soLuong: 10, cachDung: 'Tối 1', donGia: 1000, thuoc: { tenThuoc: 'Paracetamol 500mg', donVi: 'viên' } },
          ],
        },
        hoaDon: {
          id: 22,
          trangThai: TrangThaiHoaDon.CHO_THANH_TOAN,
          tienKham: '60000' as any,
          tienThuoc: 0,
          tongTien: '60000' as any,
          hinhThucThanhToan: HinhThucThanhToan.TIEN_MAT,
          ngayThanhToan: null,
        },
      },
    },
    // Lịch DA_DAT của BN 100 -> không được xuất hiện trong history, nhưng phải có trong mine
    {
      id: 3,
      benhNhanId: 100,
      bacSiId: 1,
      ngayKham: '2026-11-26',
      gioKham: '10:00:00',
      trangThai: TrangThaiLichHen.DA_DAT,
      soThuTu: null,
      loaiDat: LoaiDat.ONLINE,
      lyDoKham: 'Tái khám',
      lyDoHuy: null,
      bacSi: { taiKhoan: { hoTen: 'Nguyễn Minh Anh' }, chuyenKhoa: { tenChuyenKhoa: 'Nội tổng quát' } },
      phieuKham: null,
    },
    // Lịch DA_KHAM của bệnh nhân khác (BN 200) -> không được lọt vào của BN 100
    {
      id: 4,
      benhNhanId: 200,
      bacSiId: 1,
      ngayKham: '2026-11-24',
      gioKham: '10:00:00',
      trangThai: TrangThaiLichHen.DA_KHAM,
      soThuTu: 3,
      loaiDat: LoaiDat.ONLINE,
      lyDoKham: null,
      lyDoHuy: null,
      bacSi: { taiKhoan: { hoTen: 'Nguyễn Minh Anh' }, chuyenKhoa: { tenChuyenKhoa: 'Nội tổng quát' } },
      phieuKham: {
        trieuChung: 'Khác',
        chanDoan: 'Khác',
        ketQuaKham: null,
        ngayTaiKham: null,
        donThuoc: null,
        hoaDon: {
          id: 24,
          trangThai: TrangThaiHoaDon.CHO_THANH_TOAN,
          tienKham: 50000,
          tienThuoc: 0,
          tongTien: 50000,
          hinhThucThanhToan: HinhThucThanhToan.TIEN_MAT,
          ngayThanhToan: null,
        },
      },
    },
  ];

  const repoBenhNhan = {
    findOneBy: vi.fn(async (where: { taiKhoanId: number }) => benhNhanMap[where.taiKhoanId] ?? null),
  };
  const repoLichHen = {
    find: vi.fn(async (opts: { where: { benhNhanId: number; trangThai?: TrangThaiLichHen } }) =>
      danhSachLich
        .filter(
          (x) =>
            x.benhNhanId === opts.where.benhNhanId &&
            (opts.where.trangThai === undefined || x.trangThai === opts.where.trangThai),
        )
        .sort((a, b) => b.ngayKham.localeCompare(a.ngayKham) || b.gioKham.localeCompare(a.gioKham) || b.id - a.id),
    ),
  };

  return new LichHenService(
    repoLichHen as any,
    repoBenhNhan as any,
    {} as any,
    {} as any,
    thoiGian,
    {} as any,
  );
}

describe('LichHenService – lịch sử khám (GET /appointments/history)', () => {
  it('chỉ trả lịch DA_KHAM của chính mình, mới nhất trước, drugFee null khi chờ tính, mine không đổi', async () => {
    const svc = taoService();

    const lichSu = await svc.layLichSuKham(10);
    expect(lichSu).toHaveLength(2);
    // Mới nhất (24/11) lên trước
    expect(lichSu[0]).toMatchObject({
      id: 2,
      date: '2026-11-24',
      time: '09:00',
      doctorName: 'Võ Thanh Tùng',
      symptom: 'Sốt nhẹ',
      diagnosis: 'Cảm cúm',
      prescriptionStatus: 'new',
      visitFee: 60000,
      drugFee: null,
      total: null,
      paid: false,
      method: null,
      paidAt: null,
    });
    expect(typeof lichSu[0].visitFee).toBe('number');

    expect(lichSu[1]).toMatchObject({
      id: 1,
      date: '2026-11-20',
      prescriptionStatus: 'delivered',
      visitFee: 50000,
      drugFee: 15000,
      total: 65000,
      paid: true,
      method: 'cash',
      lines: [{ name: 'Amoxicillin 500mg', unit: 'viên', qty: 5, usage: 'Sáng 1' }],
    });
    expect(typeof lichSu[1].total).toBe('number');

    // GET /appointments/mine vẫn trả đủ cả 3 lịch của bệnh nhân 10 (kể cả DA_DAT)
    const cuaToi = await svc.layLichCuaToi(10);
    expect(cuaToi).toHaveLength(3);

    // Bệnh nhân 20 chỉ thấy lịch của chính mình (#4)
    const lichSu20 = await svc.layLichSuKham(20);
    expect(lichSu20).toHaveLength(1);
    expect(lichSu20[0]).toMatchObject({
      id: 4,
      prescriptionStatus: null,
      drugFee: 0,
      total: 50000,
    });
  });
});
