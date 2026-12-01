import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, MoreThanOrEqual, Not, Repository } from 'typeorm';
import { LichHen, LoaiDat, TrangThaiLichHen } from './lich-hen.entity.js';
import { BenhNhan } from '../benh-nhan/benh-nhan.entity.js';
import { BacSi } from '../bac-si/bac-si.entity.js';
import { LichLamViec, TrangThaiCa } from '../lich-lam-viec/lich-lam-viec.entity.js';
import { TrangThaiTaiKhoan } from '../tai-khoan/tai-khoan.entity.js';
import { TrangThaiDonThuoc } from '../don-thuoc/don-thuoc.entity.js';
import { TrangThaiHoaDon } from '../hoa-don/hoa-don.entity.js';
import { suyRaTrangThaiDon } from '../dung-chung/quy-tac-don-thuoc.js';
import {
  chuanHoaGio,
  gioSangPhut,
  khungConDatDuoc,
  kiemTraGioiHanDatLich,
  laNgayHopLe,
  ngayDatToiDa,
  sinhKhungGio,
  SO_PHUT_DAT_TRUOC_TOI_THIEU,
  SUC_CHUA_KHUNG,
} from '../dung-chung/quy-tac-lich.js';
import { ThoiGianService } from '../dung-chung/thoi-gian.service.js';
import { DatLichDto } from './lich-hen.dto.js';

@Injectable()
export class LichHenService {
  constructor(
    @InjectRepository(LichHen) private readonly repoLichHen: Repository<LichHen>,
    @InjectRepository(BenhNhan) private readonly repoBenhNhan: Repository<BenhNhan>,
    @InjectRepository(BacSi) private readonly repoBacSi: Repository<BacSi>,
    @InjectRepository(LichLamViec) private readonly repoLichLamViec: Repository<LichLamViec>,
    private readonly thoiGian: ThoiGianService,
    private readonly dataSource: DataSource,
  ) { }

  // ---- Lấy khoảng ngày đang mở đặt lịch ----
  layCuaSoDatLich() {
    const today = this.thoiGian.homNay();
    return {
      today,
      lastBookableDate: ngayDatToiDa(today),
    };
  }

  // ---- Lịch sử đã khám của bệnh nhân (GET /appointments/history) ----
  async layLichSuKham(taiKhoanId: number) {
    const benhNhan = await this.repoBenhNhan.findOneBy({ taiKhoanId });
    if (!benhNhan) return [];

    const danhSach = await this.repoLichHen.find({
      where: { benhNhanId: benhNhan.id, trangThai: TrangThaiLichHen.DA_KHAM },
      relations: {
        bacSi: {
          taiKhoan: true,
          chuyenKhoa: true,
        },
        phieuKham: {
          donThuoc: {
            danhSachChiTiet: {
              thuoc: true,
            },
          },
          hoaDon: true,
        },
      },
      order: { ngayKham: 'DESC', gioKham: 'DESC', id: 'DESC' },
    });

    return danhSach.map((lh) => {
      const pk = lh.phieuKham;
      const dt = pk?.donThuoc ?? null;
      const hd = pk?.hoaDon ?? null;
      const paid = hd?.trangThai === TrangThaiHoaDon.DA_THANH_TOAN;
      const prescriptionStatus = dt ? suyRaTrangThaiDon(dt.trangThai, paid) : null;
      const visitFee = Number(hd?.tienKham ?? 0);
      const drugFee =
        dt === null
          ? 0
          : dt.trangThai === TrangThaiDonThuoc.CHO_XU_LY
            ? null
            : Number(hd?.tienThuoc ?? dt.tongTienThuoc);
      const total = drugFee === null ? null : visitFee + drugFee;

      return {
        id: lh.id,
        date: lh.ngayKham,
        time: chuanHoaGio(lh.gioKham),
        doctorName: lh.bacSi?.taiKhoan?.hoTen ?? '',
        specialty: lh.bacSi?.chuyenKhoa?.tenChuyenKhoa ?? '',
        symptom: pk?.trieuChung ?? '',
        diagnosis: pk?.chanDoan ?? '',
        recheckDate: pk?.ngayTaiKham ?? null,
        lines: (dt?.danhSachChiTiet ?? []).map((ct) => ({
          name: ct.thuoc?.tenThuoc ?? '',
          unit: ct.thuoc?.donVi ?? '',
          qty: Number(ct.soLuong),
          usage: ct.cachDung,
        })),
        prescriptionStatus,
        visitFee,
        drugFee,
        total,
        paid,
        method: paid ? ('cash' as const) : null,
        paidAt: hd?.ngayThanhToan ?? null,
      };
    });
  }

  // ---- Lấy lịch của bệnh nhân đang đăng nhập ----
  async layLichCuaToi(taiKhoanId: number) {
    const benhNhan = await this.repoBenhNhan.findOneBy({ taiKhoanId });
    if (!benhNhan) return [];

    const danhSach = await this.repoLichHen.find({
      where: { benhNhanId: benhNhan.id },
      relations: {
        bacSi: {
          taiKhoan: true,
          chuyenKhoa: true,
        },
        phieuKham: {
          donThuoc: {
            danhSachChiTiet: {
              thuoc: true,
            },
          },
          hoaDon: true,
        },
      },
      order: { ngayKham: 'DESC', gioKham: 'DESC', id: 'DESC' },
    });

    return danhSach.map((lh) => {
      const pk = lh.phieuKham;
      const dt = pk?.donThuoc ?? null;
      const hd = pk?.hoaDon ?? null;
      const paid = hd?.trangThai === TrangThaiHoaDon.DA_THANH_TOAN;
      const drugFee =
        dt === null
          ? 0
          : dt.trangThai === TrangThaiDonThuoc.CHO_XU_LY
            ? null
            : Number(hd?.tienThuoc ?? dt.tongTienThuoc);

      return {
        id: lh.id,
        doctorId: lh.bacSiId,
        doctorName: lh.bacSi?.taiKhoan?.hoTen ?? '',
        specialty: lh.bacSi?.chuyenKhoa?.tenChuyenKhoa ?? '',
        date: lh.ngayKham,
        time: chuanHoaGio(lh.gioKham),
        status: lh.trangThai,
        queueNo: lh.soThuTu,
        walkIn: lh.loaiDat === LoaiDat.VANG_LAI,
        reason: lh.lyDoKham,
        cancelReason: lh.lyDoHuy,
        exam: pk
          ? {
            symptoms: pk.trieuChung,
            diagnosis: pk.chanDoan,
            result: pk.ketQuaKham,
            recheckDate: pk.ngayTaiKham,
          }
          : null,
        prescription: dt
          ? {
            id: dt.id,
            status: suyRaTrangThaiDon(dt.trangThai, paid),
            totalFee: Number(dt.tongTienThuoc),
            items: (dt.danhSachChiTiet ?? []).map((ct) => ({
              medicineId: ct.thuocId,
              name: ct.thuoc?.tenThuoc ?? '',
              unit: ct.thuoc?.donVi ?? '',
              qty: Number(ct.soLuong),
              unitPrice: Number(ct.donGia),
              usage: ct.cachDung,
            })),
          }
          : null,
        invoice: hd
          ? {
            id: hd.id,
            status: hd.trangThai,
            visitFee: Number(hd.tienKham),
            drugFee,
            totalFee: drugFee === null ? null : Number(hd.tongTien),
            method: hd.hinhThucThanhToan,
            paidAt: hd.ngayThanhToan,
          }
          : null,
      };
    });
  }

  private async _kiemTraTruocKhi(dto: DatLichDto, bayGio: Date, homNay: string) {
    const { doctorId, date, time } = dto;

    const bacSi = await this.repoBacSi.findOne({
      where: { id: doctorId },
      relations: { taiKhoan: true },
    });
    if (!bacSi) throw new NotFoundException('Không tìm thấy bác sĩ này.');
    if (bacSi.taiKhoan?.trangThai === TrangThaiTaiKhoan.LOCKED) {
      throw new BadRequestException('Bác sĩ này hiện không nhận lịch. Vui lòng chọn bác sĩ khác.');
    }

    if (!laNgayHopLe(date)) {
      throw new BadRequestException('Ngày khám không hợp lệ (định dạng YYYY-MM-DD).');
    }
    if (date < homNay) {
      throw new BadRequestException('Không thể đặt lịch trong quá khứ.');
    }
    if (date > ngayDatToiDa(homNay)) {
      throw new BadRequestException('Lịch tuần sau sẽ mở đặt vào Chủ nhật. Vui lòng chọn ngày sớm hơn.');
    }

    const cacCa = await this.repoLichLamViec.find({
      where: { bacSiId: doctorId, ngay: date, trangThai: TrangThaiCa.LAM },
    });
    const gioHopLe = cacCa.flatMap((ca) =>
      sinhKhungGio(ca.gioBatDau, ca.gioKetThuc, ca.thoiLuongPhut),
    );
    const gioCanDat = /^\d{2}:\d{2}(:\d{2})?$/.test(time) ? chuanHoaGio(time) : '';
    if (!gioCanDat || !gioHopLe.includes(gioCanDat)) {
      throw new ConflictException('Bác sĩ không có lịch làm việc vào giờ này.');
    }

    let conDatDuoc = true;
    if (date === homNay) {
      conDatDuoc = khungConDatDuoc(gioCanDat, 0, this.thoiGian.gioHienTai());
    } else {
      const [nam, thang, ng] = date.split('-').map(Number);
      const phut = gioSangPhut(gioCanDat);
      const mocKhung = new Date(nam, thang - 1, ng, Math.floor(phut / 60), phut % 60, 0, 0);
      conDatDuoc = mocKhung.getTime() - bayGio.getTime() >= SO_PHUT_DAT_TRUOC_TOI_THIEU * 60_000;
    }
    if (!conDatDuoc) {
      throw new ConflictException('Khung giờ này đã qua hoặc quá sát giờ khám.');
    }

    return { gioKhung: gioCanDat };
  }

  async datLich(dto: DatLichDto, taiKhoanId: number) {
    const bayGio = this.thoiGian.bayGio();
    const homNay = this.thoiGian.homNay();

    const { gioKhung } = await this._kiemTraTruocKhi(dto, bayGio, homNay);

    const benhNhan = await this.repoBenhNhan.findOneBy({ taiKhoanId });
    if (!benhNhan) throw new NotFoundException('Không tìm thấy hồ sơ bệnh nhân của tài khoản này.');

    const lichMoi = await this._luuTrongGiaoDich(dto, gioKhung, benhNhan.id);
    return this._dinhDangKetQua(lichMoi);
  }

  async doiLich(lichId: number, dto: DatLichDto, taiKhoanId: number) {
    const bayGio = this.thoiGian.bayGio();
    const homNay = this.thoiGian.homNay();

    const benhNhan = await this.repoBenhNhan.findOneBy({ taiKhoanId });
    if (!benhNhan) throw new NotFoundException('Không tìm thấy hồ sơ bệnh nhân của tài khoản này.');

    const lichCu = await this.repoLichHen.findOneBy({ id: lichId, benhNhanId: benhNhan.id });
    if (!lichCu) throw new NotFoundException('Không tìm thấy lịch hẹn của bạn.');
    if (lichCu.trangThai !== TrangThaiLichHen.DA_DAT) {
      throw new BadRequestException('Chỉ đổi được lịch đang ở trạng thái "Đã đặt".');
    }
    if (lichCu.ngayKham < homNay) {
      throw new BadRequestException('Lịch hẹn này đã qua ngày, không thể đổi.');
    }

    const gioMoiChuan = /^\d{2}:\d{2}(:\d{2})?$/.test(dto.time) ? chuanHoaGio(dto.time) : dto.time;
    if (
      lichCu.bacSiId === dto.doctorId &&
      lichCu.ngayKham === dto.date &&
      chuanHoaGio(lichCu.gioKham) === gioMoiChuan
    ) {
      throw new BadRequestException('Bạn chưa chọn ngày giờ hoặc bác sĩ khác so với lịch cũ.');
    }

    const { gioKhung } = await this._kiemTraTruocKhi(dto, bayGio, homNay);
    const lichMoi = await this._luuTrongGiaoDich(dto, gioKhung, benhNhan.id, lichId);
    return this._dinhDangKetQua(lichMoi);
  }

  private async _luuTrongGiaoDich(
    dto: DatLichDto,
    gioKhung: string,
    benhNhanId: number,
    lichId?: number,
  ) {
    return this.dataSource.transaction(async (em) => {
      // Khóa theo thứ tự cố định: bac_si -> benh_nhan -> lich_hen để tránh deadlock và chặn đặt trùng song song
      await em.findOne(BacSi, {
        where: { id: dto.doctorId },
        lock: { mode: 'pessimistic_write' },
      });

      await em.findOne(BenhNhan, {
        where: { id: benhNhanId },
        lock: { mode: 'pessimistic_write' },
      });

      let lichCu: LichHen | null = null;
      if (lichId !== undefined) {
        lichCu = await em.findOne(LichHen, {
          where: { id: lichId, benhNhanId },
          lock: { mode: 'pessimistic_write' },
        });
        if (!lichCu) throw new NotFoundException('Không tìm thấy lịch hẹn của bạn.');
        if (lichCu.trangThai !== TrangThaiLichHen.DA_DAT) {
          throw new BadRequestException('Chỉ đổi được lịch đang ở trạng thái "Đã đặt".');
        }
        if (lichCu.ngayKham < this.thoiGian.homNay()) {
          throw new BadRequestException('Lịch hẹn này đã qua ngày, không thể đổi.');
        }
      }

      // Kiểm tra lại trong transaction đề phòng quản trị viên vừa khóa bác sĩ hoặc đổi ca sang NGHI
      const bacSiTrongTx = await em.findOne(BacSi, {
        where: { id: dto.doctorId },
        relations: { taiKhoan: true },
      });
      if (!bacSiTrongTx) throw new NotFoundException('Không tìm thấy bác sĩ này.');
      if (bacSiTrongTx.taiKhoan?.trangThai === TrangThaiTaiKhoan.LOCKED) {
        throw new BadRequestException('Bác sĩ này hiện không nhận lịch. Vui lòng chọn bác sĩ khác.');
      }

      const cacCaTrongTx = await em.find(LichLamViec, {
        where: { bacSiId: dto.doctorId, ngay: dto.date, trangThai: TrangThaiCa.LAM },
      });
      const gioHopLeTrongTx = cacCaTrongTx.flatMap((ca) =>
        sinhKhungGio(ca.gioBatDau, ca.gioKetThuc, ca.thoiLuongPhut),
      );
      if (!gioHopLeTrongTx.includes(gioKhung)) {
        throw new ConflictException('Bác sĩ không có lịch làm việc vào giờ này.');
      }

      const dieuKienBoQua = lichCu ? { id: Not(lichCu.id) } : {};

      // Thứ tự báo lỗi: trùng giờ -> cùng bác sĩ/ngày -> mỗi ngày -> tổng sắp tới -> khung giờ đủ chỗ
      const soTrung = await em.count(LichHen, {
        where: {
          benhNhanId,
          ngayKham: dto.date,
          gioKham: gioKhung,
          trangThai: Not(In([TrangThaiLichHen.DA_HUY, TrangThaiLichHen.KHONG_DEN])),
          ...dieuKienBoQua,
        },
      });
      if (soTrung > 0) {
        throw new ConflictException('Bạn đã có một lịch khám khác vào đúng ngày giờ này.');
      }

      const trangThaiTinhGioiHan = In([
        TrangThaiLichHen.DA_DAT,
        TrangThaiLichHen.DA_DEN,
        TrangThaiLichHen.DANG_KHAM,
      ]);
      const homNay = this.thoiGian.homNay();

      const cungBacSiTrongNgay = await em.count(LichHen, {
        where: {
          benhNhanId,
          bacSiId: dto.doctorId,
          ngayKham: dto.date,
          trangThai: trangThaiTinhGioiHan,
          ...dieuKienBoQua,
        },
      });
      const trongNgay = await em.count(LichHen, {
        where: {
          benhNhanId,
          ngayKham: dto.date,
          trangThai: trangThaiTinhGioiHan,
          ...dieuKienBoQua,
        },
      });
      const sapToi = await em.count(LichHen, {
        where: {
          benhNhanId,
          ngayKham: MoreThanOrEqual(homNay),
          trangThai: trangThaiTinhGioiHan,
          ...dieuKienBoQua,
        },
      });

      const loiGioiHan = kiemTraGioiHanDatLich({ cungBacSiTrongNgay, trongNgay, sapToi });
      if (loiGioiHan) {
        throw new ConflictException(loiGioiHan);
      }

      const soDaDat = await em.count(LichHen, {
        where: {
          bacSiId: dto.doctorId,
          ngayKham: dto.date,
          gioKham: gioKhung,
          trangThai: Not(In([TrangThaiLichHen.DA_HUY, TrangThaiLichHen.KHONG_DEN])),
          ...dieuKienBoQua,
        },
      });
      if (soDaDat >= SUC_CHUA_KHUNG) {
        throw new ConflictException(`Khung giờ này đã đủ ${SUC_CHUA_KHUNG} người đặt. Vui lòng chọn giờ khác.`);
      }

      const lyDo = dto.reason?.trim() || null;
      if (lyDo && lyDo.length > 255) {
        throw new BadRequestException('Lý do khám quá dài (tối đa 255 ký tự).');
      }

      const mucTieu = lichCu
        ? Object.assign(lichCu, {
          bacSiId: dto.doctorId,
          ngayKham: dto.date,
          gioKham: gioKhung,
          ...(dto.reason !== undefined ? { lyDoKham: lyDo } : {}),
        })
        : em.create(LichHen, {
          benhNhanId,
          bacSiId: dto.doctorId,
          ngayKham: dto.date,
          gioKham: gioKhung,
          lyDoKham: lyDo,
          trangThai: TrangThaiLichHen.DA_DAT,
          loaiDat: LoaiDat.ONLINE,
        });

      try {
        return await em.save(LichHen, mucTieu);
      } catch (err: any) {
        const code = err?.code ?? err?.driverError?.code;
        const errno = err?.errno ?? err?.driverError?.errno;
        if (code === 'ER_DUP_ENTRY' || errno === 1062) {
          throw new ConflictException('Bạn đã có một lịch khám khác vào đúng ngày giờ này.');
        }
        throw err;
      }
    });
  }

  async huyLich(lichId: number, taiKhoanId: number) {
    const homNay = this.thoiGian.homNay();

    const benhNhan = await this.repoBenhNhan.findOneBy({ taiKhoanId });
    if (!benhNhan) throw new NotFoundException('Không tìm thấy hồ sơ bệnh nhân của tài khoản này.');

    const lich = await this.repoLichHen.findOneBy({ id: lichId, benhNhanId: benhNhan.id });
    if (!lich) throw new NotFoundException('Không tìm thấy lịch hẹn của bạn.');
    if (lich.trangThai !== TrangThaiLichHen.DA_DAT) {
      throw new BadRequestException(
        'Chỉ hủy được lịch đang ở trạng thái "Đã đặt". Lịch đã đến khám hoặc đã khám xong thì không hủy được.',
      );
    }
    if (lich.ngayKham < homNay) {
      throw new BadRequestException('Lịch hẹn này đã qua ngày, không thể hủy.');
    }

    const ketQua = await this.repoLichHen.update(
      {
        id: lichId,
        benhNhanId: benhNhan.id,
        trangThai: TrangThaiLichHen.DA_DAT,
      },
      {
        trangThai: TrangThaiLichHen.DA_HUY,
        lyDoHuy: 'Bệnh nhân tự hủy',
      },
    );
    if ((ketQua.affected ?? 0) !== 1) {
      throw new BadRequestException(
        'Chỉ hủy được lịch đang ở trạng thái "Đã đặt". Lịch đã đến khám hoặc đã khám xong thì không hủy được.',
      );
    }

    return {
      id: lich.id,
      status: TrangThaiLichHen.DA_HUY,
      cancelReason: 'Bệnh nhân tự hủy',
      message: 'Hủy lịch thành công.',
    };
  }

  private _dinhDangKetQua(lh: LichHen) {
    return {
      id: lh.id,
      doctorId: lh.bacSiId,
      date: lh.ngayKham,
      time: chuanHoaGio(lh.gioKham),
      status: lh.trangThai,
      reason: lh.lyDoKham,
    };
  }
}
