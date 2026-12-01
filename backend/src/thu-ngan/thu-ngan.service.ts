import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, DataSource, Repository } from 'typeorm';
import { HinhThucThanhToan, HoaDon, TrangThaiHoaDon } from '../hoa-don/hoa-don.entity.js';
import { DonThuoc, TrangThaiDonThuoc } from '../don-thuoc/don-thuoc.entity.js';
import { suyRaTrangThaiDon } from '../dung-chung/quy-tac-don-thuoc.js';
import { khoangNgay } from '../dung-chung/quy-tac-thong-ke.js';
import { ThoiGianService } from '../dung-chung/thoi-gian.service.js';

@Injectable()
export class ThuNganService {
  constructor(
    @InjectRepository(HoaDon) private readonly repoHoaDon: Repository<HoaDon>,
    private readonly thoiGian: ThoiGianService,
    private readonly dataSource: DataSource,
  ) { }

  async layDanhSach(status = 'pending') {
    if (status !== 'pending' && status !== 'paid') {
      throw new BadRequestException('Trạng thái lọc phải là pending hoặc paid.');
    }

    const homNay = this.thoiGian.homNay();
    const where =
      status === 'pending'
        ? { trangThai: TrangThaiHoaDon.CHO_THANH_TOAN }
        : (() => {
          const { dauNgay, cuoiNgay } = khoangNgay(homNay);
          return { trangThai: TrangThaiHoaDon.DA_THANH_TOAN, ngayThanhToan: Between(dauNgay, cuoiNgay) };
        })();

    const dsHoaDon = await this.repoHoaDon.find({
      where,
      relations: {
        phieuKham: {
          donThuoc: true,
          lichHen: {
            benhNhan: true,
            bacSi: { taiKhoan: true },
          },
        },
      },
    });

    if (status === 'pending') {
      dsHoaDon.sort((a, b) => {
        const ngayA = a.phieuKham?.lichHen?.ngayKham ?? '';
        const ngayB = b.phieuKham?.lichHen?.ngayKham ?? '';
        if (ngayA !== ngayB) return ngayA.localeCompare(ngayB);
        const sttA = a.phieuKham?.lichHen?.soThuTu ?? 0;
        const sttB = b.phieuKham?.lichHen?.soThuTu ?? 0;
        return sttA - sttB || a.id - b.id;
      });
    } else {
      dsHoaDon.sort((a, b) => {
        const tgA = a.ngayThanhToan ? new Date(a.ngayThanhToan).getTime() : 0;
        const tgB = b.ngayThanhToan ? new Date(b.ngayThanhToan).getTime() : 0;
        return tgB - tgA || b.id - a.id;
      });
    }

    return dsHoaDon.map((hd) => {
      const pk = hd.phieuKham;
      const lh = pk?.lichHen;
      const dt = pk?.donThuoc ?? null;
      const paid = hd.trangThai === TrangThaiHoaDon.DA_THANH_TOAN;
      const hasPrescription = dt !== null;
      const prescriptionStatus = dt ? suyRaTrangThaiDon(dt.trangThai, paid) : null;
      const visitFee = Number(hd.tienKham);
      const drugFee =
        dt === null
          ? 0
          : dt.trangThai === TrangThaiDonThuoc.CHO_XU_LY
            ? null
            : Number(hd.tienThuoc);
      const total = drugFee === null ? null : visitFee + drugFee;

      return {
        id: hd.id,
        appointmentId: lh?.id ?? pk?.lichHenId ?? null,
        date: lh?.ngayKham ?? null,
        queueNo: lh?.soThuTu ?? null,
        patient: {
          id: lh?.benhNhan?.id ?? lh?.benhNhanId ?? null,
          fullName: lh?.benhNhan?.hoTen ?? '',
          phone: lh?.benhNhan?.soDienThoai ?? '',
        },
        doctorName: lh?.bacSi?.taiKhoan?.hoTen ?? '',
        visitFee,
        drugFee,
        total,
        hasPrescription,
        prescriptionStatus,
        paid,
        method: paid ? ('cash' as const) : null,
        paidAt: hd.ngayThanhToan,
        canPay: !paid && drugFee !== null,
      };
    });
  }

  async thuTien(hoaDonId: number, thuNganTaiKhoanId: number, method?: string) {
    return this.dataSource.transaction(async (em) => {
      const hoaDon = await em.findOne(HoaDon, {
        where: { id: hoaDonId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!hoaDon) throw new NotFoundException('Không tìm thấy hóa đơn.');

      const donThuoc = await em.findOne(DonThuoc, {
        where: { phieuKhamId: hoaDon.phieuKhamId },
        lock: { mode: 'pessimistic_write' },
      });

      if (hoaDon.trangThai === TrangThaiHoaDon.DA_THANH_TOAN) {
        throw new BadRequestException('Hóa đơn này đã thanh toán rồi.');
      }
      if (donThuoc && donThuoc.trangThai === TrangThaiDonThuoc.CHO_XU_LY) {
        throw new BadRequestException('Dược sĩ chưa tính tiền thuốc nên chưa thu tiền được.');
      }

      const hinhThuc = (method ?? 'cash').trim();
      if (hinhThuc !== 'cash') {
        throw new BadRequestException(
          'Hình thức thanh toán này chưa được hỗ trợ. Hiện chỉ thu tiền mặt.',
        );
      }

      const paidAt = this.thoiGian.bayGio();
      const visitFee = Number(hoaDon.tienKham);
      const drugFee = donThuoc ? Number(hoaDon.tienThuoc) : 0;
      const total = visitFee + drugFee;

      hoaDon.trangThai = TrangThaiHoaDon.DA_THANH_TOAN;
      hoaDon.ngayThanhToan = paidAt;
      hoaDon.thuNganId = thuNganTaiKhoanId;
      hoaDon.hinhThucThanhToan = HinhThucThanhToan.TIEN_MAT;
      hoaDon.tienThuoc = drugFee;
      hoaDon.tongTien = total;
      await em.save(HoaDon, hoaDon);

      return {
        id: hoaDon.id,
        paid: true,
        method: 'cash' as const,
        total,
        paidAt,
        hasPrescription: donThuoc !== null,
      };
    });
  }
}
