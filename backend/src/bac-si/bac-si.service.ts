import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { BacSi } from './bac-si.entity.js';
import { TrangThaiTaiKhoan } from '../tai-khoan/tai-khoan.entity.js';
import { LichLamViec, TrangThaiCa } from '../lich-lam-viec/lich-lam-viec.entity.js';
import { LichHen, TrangThaiLichHen } from '../lich-hen/lich-hen.entity.js';
import {
  chuanHoaGio,
  gioSangPhut,
  khungConDatDuoc,
  ngayDatToiDa,
  sinhKhungGio,
  SO_PHUT_DAT_TRUOC_TOI_THIEU,
  SUC_CHUA_KHUNG,
} from '../dung-chung/quy-tac-lich.js';
import { ThoiGianService } from '../dung-chung/thoi-gian.service.js';

export interface KhungGioTrangThai {
  time: string;
  remaining: number;
  full: boolean;
  bookable: boolean;
}

function laNgayHopLe(ngay: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ngay)) return false;
  const [nam, thang, ng] = ngay.split('-').map(Number);
  const dt = new Date(nam, thang - 1, ng);
  return dt.getFullYear() === nam && dt.getMonth() === thang - 1 && dt.getDate() === ng;
}

@Injectable()
export class BacSiService {
  constructor(
    @InjectRepository(BacSi) private readonly repoBacSi: Repository<BacSi>,
    @InjectRepository(LichLamViec) private readonly repoLichLamViec: Repository<LichLamViec>,
    @InjectRepository(LichHen) private readonly repoLichHen: Repository<LichHen>,
    private readonly thoiGian: ThoiGianService,
  ) { }

  private dinhDangBacSi(bs: BacSi) {
    return {
      id: bs.id,
      fullName: bs.taiKhoan?.hoTen ?? '',
      specialtyId: bs.chuyenKhoa?.id ?? null,
      specialty: bs.chuyenKhoa?.tenChuyenKhoa ?? '',
      price: bs.giaKham,
      title: bs.hocVi,
      position: bs.chucVu,
      strengths: bs.theManh,
      experienceYears: bs.soNamKinhNghiem,
      intro: bs.gioiThieu,
    };
  }

  private laKhungConDatDuocTheoNgay(ngay: string, gio: string, daDat: number): boolean {
    const bayGio = this.thoiGian.bayGio();
    const homNay = this.thoiGian.homNay();
    if (ngay < homNay || ngay > ngayDatToiDa(homNay)) return false;
    if (ngay === homNay) {
      return khungConDatDuoc(gio, daDat, this.thoiGian.gioHienTai());
    }
    if (daDat >= SUC_CHUA_KHUNG) return false;

    const [nam, thang, ng] = ngay.split('-').map(Number);
    const phut = gioSangPhut(gio);
    const mocKhung = new Date(nam, thang - 1, ng, Math.floor(phut / 60), phut % 60, 0, 0);
    return mocKhung.getTime() - bayGio.getTime() >= SO_PHUT_DAT_TRUOC_TOI_THIEU * 60_000;
  }

  private tinhKhungGioNgay(
    ngay: string,
    danhSachCa: LichLamViec[],
    danhSachLich: LichHen[],
  ): { hasShift: boolean; slots: KhungGioTrangThai[] } {
    const tapGio = new Set<string>();
    const caSapXep = [...danhSachCa].sort((a, b) => gioSangPhut(a.gioBatDau) - gioSangPhut(b.gioBatDau));
    for (const ca of caSapXep) {
      for (const gio of sinhKhungGio(ca.gioBatDau, ca.gioKetThuc, ca.thoiLuongPhut)) {
        tapGio.add(gio);
      }
    }

    if (tapGio.size === 0) {
      return { hasShift: false, slots: [] };
    }

    const demTheoGio = new Map<string, number>();
    for (const lh of danhSachLich) {
      if (lh.trangThai === TrangThaiLichHen.DA_HUY || lh.trangThai === TrangThaiLichHen.KHONG_DEN) continue;
      const gio = chuanHoaGio(lh.gioKham);
      demTheoGio.set(gio, (demTheoGio.get(gio) ?? 0) + 1);
    }

    const gioSapXep = [...tapGio].sort((a, b) => gioSangPhut(a) - gioSangPhut(b));
    const slots: KhungGioTrangThai[] = gioSapXep.map((time) => {
      const daDat = demTheoGio.get(time) ?? 0;
      const remaining = Math.max(0, SUC_CHUA_KHUNG - daDat);
      const bookable = this.laKhungConDatDuocTheoNgay(ngay, time, daDat);
      return {
        time,
        remaining,
        full: remaining <= 0,
        bookable,
      };
    });

    return { hasShift: true, slots };
  }

  async layDanhSach(specialtyId?: number, date?: string) {
    if (date !== undefined && !laNgayHopLe(date)) {
      throw new BadRequestException('Ngày không hợp lệ (định dạng YYYY-MM-DD).');
    }

    const qb = this.repoBacSi
      .createQueryBuilder('bs')
      .innerJoinAndSelect('bs.taiKhoan', 'tk')
      .innerJoinAndSelect('bs.chuyenKhoa', 'ck')
      .where('tk.trangThai = :trangThai', { trangThai: TrangThaiTaiKhoan.ACTIVE })
      .orderBy('bs.id', 'ASC');

    if (specialtyId !== undefined) {
      qb.andWhere('ck.id = :specialtyId', { specialtyId });
    }

    const danhSachBacSi = await qb.getMany();
    if (!date) {
      return danhSachBacSi.map((bs) => this.dinhDangBacSi(bs));
    }

    if (danhSachBacSi.length === 0) return [];
    const dsId = danhSachBacSi.map((bs) => bs.id);

    const [tatCaCa, tatCaLich] = await Promise.all([
      this.repoLichLamViec.find({
        where: { bacSiId: In(dsId), ngay: date, trangThai: TrangThaiCa.LAM },
      }),
      this.repoLichHen.find({
        where: { bacSiId: In(dsId), ngayKham: date },
      }),
    ]);

    return danhSachBacSi.map((bs) => {
      const caBacSi = tatCaCa.filter((ca) => ca.bacSiId === bs.id);
      const lichBacSi = tatCaLich.filter((lh) => lh.bacSiId === bs.id);
      const { hasShift, slots } = this.tinhKhungGioNgay(date, caBacSi, lichBacSi);
      const freeSpots = slots.reduce((tong, s) => (s.bookable ? tong + s.remaining : tong), 0);
      return {
        ...this.dinhDangBacSi(bs),
        hasShift,
        freeSpots,
      };
    });
  }

  async layChiTiet(id: number) {
    const bs = await this.repoBacSi.findOne({
      where: { id },
      relations: { taiKhoan: true, chuyenKhoa: true },
    });
    if (!bs) {
      throw new NotFoundException('Không tìm thấy bác sĩ này.');
    }
    return this.dinhDangBacSi(bs);
  }

  async layKhungGio(id: number, date?: string) {
    if (!date || !laNgayHopLe(date)) {
      throw new BadRequestException('Vui lòng chọn ngày khám hợp lệ (YYYY-MM-DD).');
    }

    const bs = await this.repoBacSi.findOne({
      where: { id },
      relations: { taiKhoan: true },
    });
    if (!bs) {
      throw new NotFoundException('Không tìm thấy bác sĩ này.');
    }

    const homNay = this.thoiGian.homNay();
    const bookingOpen = date >= homNay && date <= ngayDatToiDa(homNay);

    if (bs.taiKhoan?.trangThai === TrangThaiTaiKhoan.LOCKED) {
      return { doctorId: bs.id, date, bookingOpen, hasShift: false, slots: [] };
    }

    const [danhSachCa, danhSachLich] = await Promise.all([
      this.repoLichLamViec.find({
        where: { bacSiId: id, ngay: date, trangThai: TrangThaiCa.LAM },
      }),
      this.repoLichHen.find({
        where: { bacSiId: id, ngayKham: date },
      }),
    ]);

    const { hasShift, slots } = this.tinhKhungGioNgay(date, danhSachCa, danhSachLich);
    return {
      doctorId: bs.id,
      date,
      bookingOpen,
      hasShift,
      slots,
    };
  }
}
