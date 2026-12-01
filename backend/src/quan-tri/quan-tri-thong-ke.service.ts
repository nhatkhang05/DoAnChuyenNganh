import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { HoaDon, TrangThaiHoaDon } from '../hoa-don/hoa-don.entity.js';
import { LichHen, TrangThaiLichHen } from '../lich-hen/lich-hen.entity.js';
import { DonThuoc, TrangThaiDonThuoc } from '../don-thuoc/don-thuoc.entity.js';
import { BacSi } from '../bac-si/bac-si.entity.js';
import { TrangThaiTaiKhoan } from '../tai-khoan/tai-khoan.entity.js';
import { ThoiGianService } from '../dung-chung/thoi-gian.service.js';
import {
  chiaTuanTrongThang,
  khoangNgay,
  khoangThongKe,
  lietKeNgay,
  ngayChuoiDiaPhuong,
  nhanThuTrongTuan,
} from '../dung-chung/quy-tac-thong-ke.js';

@Injectable()
export class QuanTriThongKeService {
  constructor(
    @InjectRepository(HoaDon) private readonly repoHoaDon: Repository<HoaDon>,
    @InjectRepository(LichHen) private readonly repoLichHen: Repository<LichHen>,
    @InjectRepository(DonThuoc) private readonly repoDonThuoc: Repository<DonThuoc>,
    @InjectRepository(BacSi) private readonly repoBacSi: Repository<BacSi>,
    private readonly thoiGian: ThoiGianService,
  ) { }

  async layThongKe(range?: string) {
    const homNay = this.thoiGian.homNay();
    const { from, to } = khoangThongKe(range, homNay);
    const muc = (range ?? 'today') as 'today' | 'week' | 'month';
    const { dauNgay } = khoangNgay(from);
    const { cuoiNgay } = khoangNgay(to);

    const [dsHoaDon, dsLich, dsDon, dsBacSi] = await Promise.all([
      this.repoHoaDon.find({
        where: {
          trangThai: TrangThaiHoaDon.DA_THANH_TOAN,
          ngayThanhToan: Between(dauNgay, cuoiNgay),
        },
        relations: {
          phieuKham: { lichHen: true },
        },
      }),
      this.repoLichHen.find({
        where: { ngayKham: Between(from, to) },
      }),
      this.repoDonThuoc.find({
        where: {
          trangThai: TrangThaiDonThuoc.DA_GIAO,
          ngayGiao: Between(dauNgay, cuoiNgay),
        },
      }),
      this.repoBacSi.find({
        relations: { taiKhoan: true },
      }),
    ]);

    // Lọc lại trong code để an toàn cả với repository giả trong unit test
    const hoaDonHopLe = dsHoaDon.filter((hd) => {
      if (hd.trangThai !== TrangThaiHoaDon.DA_THANH_TOAN || !hd.ngayThanhToan) return false;
      const ngay = ngayChuoiDiaPhuong(hd.ngayThanhToan);
      return ngay >= from && ngay <= to;
    });
    const lichHopLe = dsLich.filter((lh) => lh.ngayKham >= from && lh.ngayKham <= to);
    const donDaGiao = dsDon.filter((dt) => {
      if (dt.trangThai !== TrangThaiDonThuoc.DA_GIAO || !dt.ngayGiao) return false;
      const ngay = ngayChuoiDiaPhuong(dt.ngayGiao);
      return ngay >= from && ngay <= to;
    });

    const revenue = hoaDonHopLe.reduce((tong, hd) => tong + Number(hd.tongTien ?? 0), 0);

    const status = {
      done: 0,
      waiting: 0,
      booked: 0,
      cancelled: 0,
      noShow: 0,
    };
    const luotTheoBs = new Map<number, number>();
    let lichKhacHuy = 0;

    for (const lh of lichHopLe) {
      if (lh.trangThai !== TrangThaiLichHen.DA_HUY) {
        lichKhacHuy++;
      }
      if (lh.trangThai === TrangThaiLichHen.DA_KHAM) {
        status.done++;
        luotTheoBs.set(lh.bacSiId, (luotTheoBs.get(lh.bacSiId) ?? 0) + 1);
      } else if (
        lh.trangThai === TrangThaiLichHen.DA_DEN ||
        lh.trangThai === TrangThaiLichHen.DANG_KHAM
      ) {
        status.waiting++;
      } else if (lh.trangThai === TrangThaiLichHen.DA_DAT) {
        status.booked++;
      } else if (lh.trangThai === TrangThaiLichHen.DA_HUY) {
        status.cancelled++;
      } else if (lh.trangThai === TrangThaiLichHen.KHONG_DEN) {
        status.noShow++;
      }
    }

    const tienTheoBs = new Map<number, number>();
    const tienTheoNgay = new Map<string, number>();
    for (const hd of hoaDonHopLe) {
      const tien = Number(hd.tongTien ?? 0);
      const ngay = ngayChuoiDiaPhuong(hd.ngayThanhToan!);
      tienTheoNgay.set(ngay, (tienTheoNgay.get(ngay) ?? 0) + tien);

      const bsId = hd.phieuKham?.lichHen?.bacSiId ?? hd.phieuKham?.lichHen?.bacSi?.id;
      if (bsId !== undefined) {
        tienTheoBs.set(bsId, (tienTheoBs.get(bsId) ?? 0) + tien);
      }
    }

    // Lấy bác sĩ đang hoạt động + bác sĩ bị khóa nhưng có phát sinh lượt/doanh thu trong khoảng
    const byDoctor = dsBacSi
      .filter((bs) => {
        const dangHoatDong = bs.taiKhoan?.trangThai !== TrangThaiTaiKhoan.LOCKED;
        const coLuot = (luotTheoBs.get(bs.id) ?? 0) > 0;
        const coDoanhThu = (tienTheoBs.get(bs.id) ?? 0) > 0;
        return dangHoatDong || coLuot || coDoanhThu;
      })
      .map((bs) => ({
        doctorId: bs.id,
        doctorName: bs.taiKhoan?.hoTen ?? '',
        visits: luotTheoBs.get(bs.id) ?? 0,
        revenue: tienTheoBs.get(bs.id) ?? 0,
      }))
      .sort(
        (a, b) =>
          b.visits - a.visits ||
          a.doctorName.localeCompare(b.doctorName, 'vi') ||
          a.doctorId - b.doctorId,
      );

    let bars: Array<{ label: string; value: number }>;
    if (muc === 'today') {
      bars = byDoctor.map((d) => ({
        label: d.doctorName.trim().split(/\s+/).pop() ?? '',
        value: d.revenue,
      }));
    } else if (muc === 'week') {
      bars = lietKeNgay(from, to).map((ngay) => ({
        label: nhanThuTrongTuan(ngay),
        value: tienTheoNgay.get(ngay) ?? 0,
      }));
    } else {
      bars = chiaTuanTrongThang(from, to).map((tuan) => {
        let tongTuan = 0;
        for (const [ngay, tien] of tienTheoNgay.entries()) {
          if (ngay >= tuan.tuNgay && ngay <= tuan.denNgay) {
            tongTuan += tien;
          }
        }
        return { label: tuan.label, value: tongTuan };
      });
    }

    return {
      range: muc,
      from,
      to,
      revenue,
      cards: {
        booked: lichKhacHuy,
        done: status.done,
        delivered: donDaGiao.length,
      },
      bars,
      status,
      byDoctor,
    };
  }
}
