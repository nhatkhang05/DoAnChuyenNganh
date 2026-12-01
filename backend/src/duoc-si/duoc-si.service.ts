import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, DataSource, In, Repository } from 'typeorm';
import { DonThuoc, TrangThaiDonThuoc } from '../don-thuoc/don-thuoc.entity.js';
import { ChiTietDonThuoc } from '../chi-tiet-don-thuoc/chi-tiet-don-thuoc.entity.js';
import { HoaDon, TrangThaiHoaDon } from '../hoa-don/hoa-don.entity.js';
import { suyRaTrangThaiDon } from '../dung-chung/quy-tac-don-thuoc.js';
import { khoangNgay } from '../dung-chung/quy-tac-thong-ke.js';
import { ThoiGianService } from '../dung-chung/thoi-gian.service.js';

@Injectable()
export class DuocSiService {
  constructor(
    @InjectRepository(DonThuoc) private readonly repoDonThuoc: Repository<DonThuoc>,
    private readonly thoiGian: ThoiGianService,
    private readonly dataSource: DataSource,
  ) { }

  async layDanhSach(status = 'pending') {
    if (status !== 'pending' && status !== 'delivered') {
      throw new BadRequestException('Trạng thái lọc phải là pending hoặc delivered.');
    }

    const homNay = this.thoiGian.homNay();
    const where =
      status === 'pending'
        ? { trangThai: In([TrangThaiDonThuoc.CHO_XU_LY, TrangThaiDonThuoc.DA_TINH_TIEN]) }
        : (() => {
          const { dauNgay, cuoiNgay } = khoangNgay(homNay);
          return { trangThai: TrangThaiDonThuoc.DA_GIAO, ngayGiao: Between(dauNgay, cuoiNgay) };
        })();

    const dsDon = await this.repoDonThuoc.find({
      where,
      relations: {
        phieuKham: {
          hoaDon: true,
          lichHen: {
            benhNhan: true,
            bacSi: { taiKhoan: true, chuyenKhoa: true },
          },
        },
        danhSachChiTiet: { thuoc: true },
      },
    });

    dsDon.sort((a, b) => {
      const ngayA = a.phieuKham?.lichHen?.ngayKham ?? '';
      const ngayB = b.phieuKham?.lichHen?.ngayKham ?? '';
      if (ngayA !== ngayB) return ngayA.localeCompare(ngayB);
      const sttA = a.phieuKham?.lichHen?.soThuTu ?? 0;
      const sttB = b.phieuKham?.lichHen?.soThuTu ?? 0;
      return sttA - sttB || a.id - b.id;
    });

    return dsDon.map((dt) => {
      const pk = dt.phieuKham;
      const lh = pk?.lichHen;
      const hd = pk?.hoaDon;
      const paid = hd?.trangThai === TrangThaiHoaDon.DA_THANH_TOAN;
      const trangThaiHienThi = suyRaTrangThaiDon(dt.trangThai, paid);
      const visitFee = Number(hd?.tienKham ?? 0);
      const drugFee = dt.trangThai === TrangThaiDonThuoc.CHO_XU_LY ? null : Number(dt.tongTienThuoc);
      const total = drugFee === null ? null : visitFee + drugFee;

      return {
        id: dt.id,
        appointmentId: lh?.id ?? pk?.lichHenId ?? null,
        date: lh?.ngayKham ?? null,
        queueNo: lh?.soThuTu ?? null,
        patient: {
          id: lh?.benhNhan?.id ?? lh?.benhNhanId ?? null,
          fullName: lh?.benhNhan?.hoTen ?? '',
          phone: lh?.benhNhan?.soDienThoai ?? '',
        },
        doctorName: lh?.bacSi?.taiKhoan?.hoTen ?? '',
        specialty: lh?.bacSi?.chuyenKhoa?.tenChuyenKhoa ?? '',
        status: trangThaiHienThi,
        lines: (dt.danhSachChiTiet ?? []).map((ct) => {
          const qty = Number(ct.soLuong);
          const unitPrice = Number(ct.donGia);
          return {
            medicineId: ct.thuocId,
            name: ct.thuoc?.tenThuoc ?? '',
            unit: ct.thuoc?.donVi ?? '',
            qty,
            usage: ct.cachDung,
            unitPrice,
            amount: qty * unitPrice,
          };
        }),
        drugFee,
        visitFee,
        total,
        paid,
      };
    });
  }

  async tinhTienThuoc(donId: number, duocSiTaiKhoanId: number) {
    return this.dataSource.transaction(async (em) => {
      const donBanDau = await em.findOne(DonThuoc, { where: { id: donId } });
      if (!donBanDau) throw new NotFoundException('Không tìm thấy đơn thuốc.');

      const hoaDon = await em.findOne(HoaDon, {
        where: { phieuKhamId: donBanDau.phieuKhamId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!hoaDon) throw new NotFoundException('Không tìm thấy hóa đơn của đơn thuốc này.');

      const donThuoc = await em.findOne(DonThuoc, {
        where: { id: donId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!donThuoc) throw new NotFoundException('Không tìm thấy đơn thuốc.');

      if (donThuoc.trangThai !== TrangThaiDonThuoc.CHO_XU_LY) {
        throw new BadRequestException('Đơn thuốc này đã được tính tiền rồi.');
      }
      if (hoaDon.trangThai === TrangThaiHoaDon.DA_THANH_TOAN) {
        throw new BadRequestException('Hóa đơn này đã thanh toán.');
      }

      const dsChiTiet = await em.find(ChiTietDonThuoc, {
        where: { donThuocId: donThuoc.id },
      });
      const drugFee = dsChiTiet.reduce(
        (tong, ct) => tong + Number(ct.soLuong) * Number(ct.donGia),
        0,
      );
      const visitFee = Number(hoaDon.tienKham);
      const total = visitFee + drugFee;

      donThuoc.tongTienThuoc = drugFee;
      donThuoc.trangThai = TrangThaiDonThuoc.DA_TINH_TIEN;
      donThuoc.duocSiId = duocSiTaiKhoanId;
      donThuoc.ngayTinhTien = this.thoiGian.bayGio();

      hoaDon.tienThuoc = drugFee;
      hoaDon.tongTien = total;

      await em.save(DonThuoc, donThuoc);
      await em.save(HoaDon, hoaDon);

      return {
        id: donThuoc.id,
        status: 'waitingPay' as const,
        drugFee,
        visitFee,
        total,
      };
    });
  }

  async giaoThuoc(donId: number, duocSiTaiKhoanId: number) {
    return this.dataSource.transaction(async (em) => {
      const donBanDau = await em.findOne(DonThuoc, { where: { id: donId } });
      if (!donBanDau) throw new NotFoundException('Không tìm thấy đơn thuốc.');

      const hoaDon = await em.findOne(HoaDon, {
        where: { phieuKhamId: donBanDau.phieuKhamId },
        lock: { mode: 'pessimistic_write' },
      });

      const donThuoc = await em.findOne(DonThuoc, {
        where: { id: donId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!donThuoc) throw new NotFoundException('Không tìm thấy đơn thuốc.');

      if (donThuoc.trangThai === TrangThaiDonThuoc.DA_GIAO) {
        throw new BadRequestException('Đơn thuốc này đã giao rồi.');
      }
      if (
        donThuoc.trangThai !== TrangThaiDonThuoc.DA_TINH_TIEN ||
        hoaDon?.trangThai !== TrangThaiHoaDon.DA_THANH_TOAN
      ) {
        throw new BadRequestException('Bệnh nhân chưa thanh toán nên chưa giao thuốc được.');
      }

      const deliveredAt = this.thoiGian.bayGio();
      donThuoc.trangThai = TrangThaiDonThuoc.DA_GIAO;
      donThuoc.ngayGiao = deliveredAt;
      donThuoc.duocSiId = duocSiTaiKhoanId;
      await em.save(DonThuoc, donThuoc);

      return {
        id: donThuoc.id,
        status: 'delivered' as const,
        deliveredAt,
      };
    });
  }
}
