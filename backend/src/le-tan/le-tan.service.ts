import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Between,
  DataSource,
  EntityManager,
  In,
  IsNull,
  Like,
  Not,
  Repository,
} from 'typeorm';
import { LichHen, LoaiDat, TrangThaiLichHen } from '../lich-hen/lich-hen.entity.js';
import { BacSi } from '../bac-si/bac-si.entity.js';
import { LichLamViec, TrangThaiCa } from '../lich-lam-viec/lich-lam-viec.entity.js';
import { BenhNhan, GioiTinh } from '../benh-nhan/benh-nhan.entity.js';
import { TaiKhoan, TrangThaiTaiKhoan } from '../tai-khoan/tai-khoan.entity.js';
import {
  chonKhungGanNhat,
  chuanHoaGio,
  denTreQuaMuc,
  gioSangPhut,
  gioUuTien,
  sinhKhungGio,
  SUC_CHUA_KHUNG,
} from '../dung-chung/quy-tac-lich.js';
import { ThoiGianService } from '../dung-chung/thoi-gian.service.js';
import { DangKyVangLaiDto, SuaBenhNhanDto, SuaLichKhamLeTanDto } from './le-tan.dto.js';

const SO_LAN_THU_LAI_STT = 3;

export interface GoiYBacSi {
  doctorId: number;
  fullName: string;
  freeSpots: number;
}

function lamSachTen(s: string): string {
  return s.trim().replace(/\s+/g, ' ');
}

function chuanHoaSdt(s: string): string {
  return s.replace(/\D/g, '');
}

function laNgayHopLe(ngay: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ngay)) return false;
  const [nam, thang, ng] = ngay.split('-').map(Number);
  const dt = new Date(nam, thang - 1, ng);
  return dt.getFullYear() === nam && dt.getMonth() === thang - 1 && dt.getDate() === ng;
}

function congNgayChuoi(ngay: string, soNgay: number): string {
  const [nam, thang, ng] = ngay.split('-').map(Number);
  const dt = new Date(nam, thang - 1, ng + soNgay);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function tinhKhoangCachNgay(tuNgay: string, denNgay: string): number {
  const [y1, m1, d1] = tuNgay.split('-').map(Number);
  const [y2, m2, d2] = denNgay.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
}

function laLoiTrungDb(err: unknown): { trung: boolean; message: string } {
  const loiDb = err as {
    code?: string;
    errno?: number;
    message?: string;
    driverError?: { code?: string; errno?: number; message?: string };
  };
  const code = loiDb?.code ?? loiDb?.driverError?.code;
  const errno = loiDb?.errno ?? loiDb?.driverError?.errno;
  const message = String(loiDb?.driverError?.message ?? loiDb?.message ?? '');
  return { trung: code === 'ER_DUP_ENTRY' || errno === 1062, message };
}

@Injectable()
export class LeTanService {
  // Lưu STT cao nhất đã cấp theo ngày trong tiến trình để không tái sử dụng số cũ sau khi hoàn tác
  private readonly sttCaoNhatTheoNgay = new Map<string, number>();

  constructor(
    @InjectRepository(LichHen) private readonly repoLichHen: Repository<LichHen>,
    @InjectRepository(BenhNhan) private readonly repoBenhNhan: Repository<BenhNhan>,
    @InjectRepository(BacSi) private readonly repoBacSi: Repository<BacSi>,
    @InjectRepository(LichLamViec) private readonly repoCa: Repository<LichLamViec>,
    private readonly thoiGian: ThoiGianService,
    private readonly dataSource: DataSource,
  ) { }

  // ---- Lấy danh sách lịch của hôm nay ----
  async layDanhSachHomNay(doctorId?: number) {
    const homNay = this.thoiGian.homNay();
    const dsLich = await this.repoLichHen.find({
      where: {
        ngayKham: homNay,
        ...(doctorId !== undefined ? { bacSiId: doctorId } : {}),
      },
      relations: {
        bacSi: { taiKhoan: true, chuyenKhoa: true },
        benhNhan: true,
      },
      order: { gioKham: 'ASC', id: 'ASC' },
    });

    return dsLich.map((lh) => ({
      id: lh.id,
      doctorId: lh.bacSiId,
      doctorName: lh.bacSi?.taiKhoan?.hoTen ?? '',
      specialty: lh.bacSi?.chuyenKhoa?.tenChuyenKhoa ?? '',
      patient: {
        id: lh.benhNhan?.id ?? lh.benhNhanId,
        fullName: lh.benhNhan?.hoTen ?? '',
        phone: lh.benhNhan?.soDienThoai ?? '',
      },
      time: chuanHoaGio(lh.gioKham),
      arrivedAt: lh.gioDen ? chuanHoaGio(lh.gioDen) : null,
      queueNo: lh.soThuTu,
      status: lh.trangThai,
      walkIn: lh.loaiDat === LoaiDat.VANG_LAI,
      reason: lh.lyDoKham,
      priorityTime: lh.gioDen ? gioUuTien(lh.gioKham, lh.gioDen) : null,
    }));
  }

  // ---- Xác nhận bệnh nhân đến (DA_DAT -> DA_DEN) ----
  async xacNhanDen(id: number) {
    const ketQua = await this._chayCoThuLaiStt(() =>
      this.dataSource.transaction(async (em) => {
        const homNay = this.thoiGian.homNay();
        const gioHienTai = this.thoiGian.gioHienTai();

        const lich = await this._docVaKhoaLich(em, id);

        if (lich.ngayKham !== homNay) {
          throw new BadRequestException('Chỉ xác nhận được lịch của hôm nay.');
        }
        if (lich.trangThai !== TrangThaiLichHen.DA_DAT) {
          throw new BadRequestException('Lịch hẹn này không ở trạng thái "Đã đặt".');
        }

        await this._chuyenLichDen(em, lich, homNay, gioHienTai);

        return {
          ngayKham: homNay,
          data: {
            id: lich.id,
            queueNo: lich.soThuTu,
            status: lich.trangThai,
            time: chuanHoaGio(lich.gioKham),
            arrivedAt: chuanHoaGio(lich.gioDen!),
            priorityTime: gioUuTien(lich.gioKham, lich.gioDen!),
          },
        };
      }),
    );
    this._ghiNhanSttDaCap(ketQua.ngayKham, ketQua.data.queueNo);
    return ketQua.data;
  }

  // ---- Dời lịch cho bệnh nhân đến trễ quá 30 phút (giữ nguyên bác sĩ) ----
  async doiLichTre(id: number) {
    const ketQua = await this._chayCoThuLaiStt(() =>
      this.dataSource.transaction(async (em) => {
        const homNay = this.thoiGian.homNay();
        const gioHienTai = this.thoiGian.gioHienTai();

        const lich = await this._docVaKhoaLich(em, id);

        if (lich.ngayKham !== homNay) {
          throw new BadRequestException('Chỉ xác nhận được lịch của hôm nay.');
        }
        if (lich.trangThai !== TrangThaiLichHen.DA_DAT) {
          throw new BadRequestException('Lịch hẹn này không ở trạng thái "Đã đặt".');
        }
        if (!denTreQuaMuc(lich.gioKham, gioHienTai)) {
          throw new BadRequestException('Bệnh nhân chưa trễ quá 30 phút, hãy bấm "đã đến".');
        }

        const khungMoi = await this._chonKhungGanNhatCuaBacSi(
          em,
          lich.bacSiId,
          homNay,
          gioHienTai,
          lich.id,
        );

        if (!khungMoi) {
          const suggestions = await this.goiYBacSiCungChuyenKhoa(
            em,
            lich.bacSiId,
            homNay,
            gioHienTai,
          );
          throw new ConflictException({
            message: 'Bác sĩ này hôm nay đã hết chỗ.',
            options: { otherDay: true, suggestions },
          });
        }

        // Bệnh nhân không được có lịch khác vào đúng khung mới
        const soTrung = await em.count(LichHen, {
          where: {
            benhNhanId: lich.benhNhanId,
            ngayKham: homNay,
            gioKham: khungMoi,
            trangThai: Not(In([TrangThaiLichHen.DA_HUY, TrangThaiLichHen.KHONG_DEN])),
            id: Not(lich.id),
          },
        });
        if (soTrung > 0) {
          throw new ConflictException('Bệnh nhân đã có một lịch khám khác vào đúng giờ này.');
        }

        const soThuTu = await this._laySoThuTuTiepTheo(em, homNay);
        lich.gioKham = khungMoi;
        lich.gioDen = gioHienTai;
        lich.trangThai = TrangThaiLichHen.DA_DEN;
        lich.soThuTu = soThuTu;

        await em.save(LichHen, lich);

        return {
          ngayKham: homNay,
          data: {
            id: lich.id,
            doctorId: lich.bacSiId,
            time: chuanHoaGio(lich.gioKham),
            queueNo: lich.soThuTu,
            status: lich.trangThai,
            priorityTime: gioUuTien(lich.gioKham, lich.gioDen),
          },
        };
      }),
    );
    this._ghiNhanSttDaCap(ketQua.ngayKham, ketQua.data.queueNo);
    return ketQua.data;
  }

  // ---- Báo không đến (DA_DAT -> KHONG_DEN) ----
  async baoKhongDen(id: number) {
    const homNay = this.thoiGian.homNay();
    const gioHienTai = this.thoiGian.gioHienTai();

    const lich = await this.repoLichHen.findOneBy({ id });
    if (!lich) throw new NotFoundException('Không tìm thấy lịch hẹn.');
    if (lich.ngayKham !== homNay) {
      throw new BadRequestException('Chỉ xác nhận được lịch của hôm nay.');
    }
    if (lich.trangThai !== TrangThaiLichHen.DA_DAT) {
      throw new BadRequestException('Lịch hẹn này không ở trạng thái "Đã đặt".');
    }
    if (gioSangPhut(gioHienTai) - gioSangPhut(lich.gioKham) < 30) {
      throw new BadRequestException('Chưa quá 30 phút so với giờ hẹn, chưa thể báo không đến.');
    }

    const ketQua = await this.repoLichHen.update(
      { id, trangThai: TrangThaiLichHen.DA_DAT },
      { trangThai: TrangThaiLichHen.KHONG_DEN },
    );
    if ((ketQua.affected ?? 0) !== 1) {
      throw new BadRequestException('Lịch hẹn này không ở trạng thái "Đã đặt".');
    }

    return {
      id: lich.id,
      status: TrangThaiLichHen.KHONG_DEN,
    };
  }

  // ---- Cấp số mới cho bệnh nhân đã đến nhưng bị bỏ lượt ----
  async capSoMoi(id: number) {
    const ketQua = await this._chayCoThuLaiStt(() =>
      this.dataSource.transaction(async (em) => {
        const homNay = this.thoiGian.homNay();
        const gioHienTai = this.thoiGian.gioHienTai();

        const lich = await this._docVaKhoaLich(em, id);
        if (lich.ngayKham !== homNay || lich.trangThai !== TrangThaiLichHen.DA_DEN) {
          throw new BadRequestException('Chỉ cấp số mới cho bệnh nhân đã đến và đang chờ.');
        }

        const sttCu = lich.soThuTu;
        const soThuTu = await this._laySoThuTuTiepTheo(em, homNay);
        lich.soThuTu = soThuTu;
        lich.gioDen = gioHienTai;

        await em.save(LichHen, lich);

        return {
          ngayKham: homNay,
          sttCu,
          data: {
            id: lich.id,
            queueNo: lich.soThuTu,
            arrivedAt: chuanHoaGio(lich.gioDen),
            priorityTime: gioUuTien(lich.gioKham, lich.gioDen),
          },
        };
      }),
    );
    this._ghiNhanSttDaCap(ketQua.ngayKham, ketQua.sttCu);
    this._ghiNhanSttDaCap(ketQua.ngayKham, ketQua.data.queueNo);
    return ketQua.data;
  }

  // ---- Hoàn tác "đã đến" (DA_DEN -> DA_DAT, chỉ lịch đặt trước hôm nay) ----
  async hoanTacDen(id: number) {
    const ketQua = await this.dataSource.transaction(async (em) => {
      const homNay = this.thoiGian.homNay();
      const lich = await this._docVaKhoaLich(em, id);

      if (lich.ngayKham !== homNay) {
        throw new BadRequestException('Chỉ hoàn tác được lịch của hôm nay.');
      }
      if (lich.trangThai !== TrangThaiLichHen.DA_DEN) {
        throw new BadRequestException('Chỉ hoàn tác được lịch đã đến và chưa khám.');
      }
      if (lich.loaiDat === LoaiDat.VANG_LAI) {
        throw new BadRequestException('Khám vãng lai không hoàn tác được, hãy chọn "Hủy lượt khám".');
      }

      const sttCu = lich.soThuTu;
      const daCapNhat = await em.update(
        LichHen,
        { id: lich.id, trangThai: TrangThaiLichHen.DA_DEN },
        {
          trangThai: TrangThaiLichHen.DA_DAT,
          soThuTu: null,
          gioDen: null,
        },
      );
      if ((daCapNhat.affected ?? 0) !== 1) {
        throw new BadRequestException('Chỉ hoàn tác được lịch đã đến và chưa khám.');
      }

      return {
        ngayKham: homNay,
        sttCu,
        data: {
          id: lich.id,
          status: TrangThaiLichHen.DA_DAT,
          queueNo: null,
          arrivedAt: null,
        },
      };
    });
    this._ghiNhanSttDaCap(ketQua.ngayKham, ketQua.sttCu);
    return ketQua.data;
  }

  // ---- Hủy lượt khám (DA_DEN -> DA_HUY, giữ nguyên số thứ tự và giờ đến) ----
  async huyLuot(id: number) {
    const ketQua = await this.dataSource.transaction(async (em) => {
      const homNay = this.thoiGian.homNay();
      const lich = await this._docVaKhoaLich(em, id);

      if (lich.ngayKham !== homNay) {
        throw new BadRequestException('Chỉ hủy được lượt khám của hôm nay.');
      }
      if (lich.trangThai !== TrangThaiLichHen.DA_DEN) {
        throw new BadRequestException('Chỉ hủy được lượt khám đã đến và chưa khám.');
      }

      const daCapNhat = await em.update(
        LichHen,
        { id: lich.id, trangThai: TrangThaiLichHen.DA_DEN },
        {
          trangThai: TrangThaiLichHen.DA_HUY,
          lyDoHuy: 'Lễ tân hủy lượt',
        },
      );
      if ((daCapNhat.affected ?? 0) !== 1) {
        throw new BadRequestException('Chỉ hủy được lượt khám đã đến và chưa khám.');
      }

      return {
        ngayKham: homNay,
        data: {
          id: lich.id,
          status: TrangThaiLichHen.DA_HUY,
          queueNo: lich.soThuTu,
        },
      };
    });
    this._ghiNhanSttDaCap(ketQua.ngayKham, ketQua.data.queueNo);
    return ketQua.data;
  }

  // ---- Đăng ký khám vãng lai (POST /reception/walk-ins) ----
  async dangKyVangLai(dto: DangKyVangLaiDto) {
    const hoTen = this._kiemTraHoTen(dto.fullName);
    const sdt = this._kiemTraSdt(dto.phone);
    const namSinh = this._kiemTraNamSinh(dto.birthYear);
    const gioiTinh = this._kiemTraGioiTinh(dto.gender);
    const lyDo = this._kiemTraLyDo(dto.reason);

    // Kiểm tra bác sĩ tồn tại và không bị khóa trước khi tạo hồ sơ vãng lai
    const bacSiKiemTra = await this.repoBacSi.findOne({
      where: { id: dto.doctorId },
      relations: { taiKhoan: true },
    });
    if (!bacSiKiemTra) throw new NotFoundException('Không tìm thấy bác sĩ này.');
    if (bacSiKiemTra.taiKhoan?.trangThai === TrangThaiTaiKhoan.LOCKED) {
      throw new BadRequestException('Bác sĩ này hiện không nhận khám. Vui lòng chọn bác sĩ khác.');
    }

    // Tìm theo đúng họ tên + SĐT; nếu chưa có thì tạo (gặp ER_DUP_ENTRY do tạo song song thì đọc lại)
    const benhNhan = await this._timHoacTaoBenhNhan(hoTen, sdt, namSinh, gioiTinh);

    const ketQua = await this._chayCoThuLaiStt(() =>
      this.dataSource.transaction(async (em) => {
        const homNay = this.thoiGian.homNay();
        const gioHienTai = this.thoiGian.gioHienTai();

        // Luôn khóa bác sĩ trước rồi mới kiểm tra lịch hẹn
        await em.findOne(BacSi, {
          where: { id: dto.doctorId },
          lock: { mode: 'pessimistic_write' },
        });
        const bacSi = await em.findOne(BacSi, {
          where: { id: dto.doctorId },
          relations: { taiKhoan: true },
        });
        if (!bacSi) throw new NotFoundException('Không tìm thấy bác sĩ này.');
        if (bacSi.taiKhoan?.trangThai === TrangThaiTaiKhoan.LOCKED) {
          throw new BadRequestException('Bác sĩ này hiện không nhận khám. Vui lòng chọn bác sĩ khác.');
        }

        // Kiểm tra hồ sơ đã có lịch hôm nay chưa khám xong chưa
        const lichChuaXong = await em.findOne(LichHen, {
          where: {
            benhNhanId: benhNhan.id,
            ngayKham: homNay,
            trangThai: In([
              TrangThaiLichHen.DA_DAT,
              TrangThaiLichHen.DA_DEN,
              TrangThaiLichHen.DANG_KHAM,
            ]),
          },
          order: { gioKham: 'ASC', id: 'ASC' },
        });

        if (lichChuaXong) {
          const lichKhoa = await em.findOne(LichHen, {
            where: { id: lichChuaXong.id },
            lock: { mode: 'pessimistic_write' },
          });
          if (
            lichKhoa &&
            lichKhoa.trangThai === TrangThaiLichHen.DA_DAT &&
            lichKhoa.bacSiId === dto.doctorId
          ) {
            // Đang DA_DAT với đúng bác sĩ này -> xử lý giống arrive ở 05a
            await this._chuyenLichDen(em, lichKhoa, homNay, gioHienTai, dto.reason !== undefined ? lyDo : undefined);
            return {
              ngayKham: homNay,
              data: {
                id: lichKhoa.id,
                patientId: benhNhan.id,
                queueNo: lichKhoa.soThuTu,
                time: chuanHoaGio(lichKhoa.gioKham),
                status: lichKhoa.trangThai,
                priorityTime: gioUuTien(lichKhoa.gioKham, lichKhoa.gioDen!),
              },
            };
          }
          throw new ConflictException(
            'Bệnh nhân này đã có lịch khám hôm nay, hãy xem trong danh sách lịch hẹn.',
          );
        }

        // Chọn khung gần nhất còn chỗ trong các ca LAM hôm nay của đúng bác sĩ đó
        const khungMoi = await this._chonKhungGanNhatCuaBacSi(
          em,
          dto.doctorId,
          homNay,
          gioHienTai,
        );
        if (!khungMoi) {
          const suggestions = await this.goiYBacSiCungChuyenKhoa(
            em,
            dto.doctorId,
            homNay,
            gioHienTai,
          );
          throw new ConflictException({
            message: 'Bác sĩ này hôm nay đã hết chỗ.',
            options: { otherDay: true, suggestions },
          });
        }

        const soThuTu = await this._laySoThuTuTiepTheo(em, homNay);
        const lichMoi = em.create(LichHen, {
          benhNhanId: benhNhan.id,
          bacSiId: dto.doctorId,
          ngayKham: homNay,
          gioKham: khungMoi,
          gioDen: gioHienTai,
          soThuTu,
          loaiDat: LoaiDat.VANG_LAI,
          lyDoKham: lyDo,
          trangThai: TrangThaiLichHen.DA_DEN,
        });

        const daLuu = await em.save(LichHen, lichMoi);
        return {
          ngayKham: homNay,
          data: {
            id: daLuu.id,
            patientId: benhNhan.id,
            queueNo: daLuu.soThuTu,
            time: chuanHoaGio(daLuu.gioKham),
            status: daLuu.trangThai,
            priorityTime: gioUuTien(daLuu.gioKham, daLuu.gioDen!),
          },
        };
      }),
    );
    this._ghiNhanSttDaCap(ketQua.ngayKham, ketQua.data.queueNo);
    return ketQua.data;
  }

  // ---- Tìm hồ sơ bệnh nhân theo họ tên hoặc SĐT (GET /reception/patients?q=) ----
  async timBenhNhan(q?: string) {
    const tuKhoa = q ? lamSachTen(q) : '';
    if (tuKhoa.length < 2) {
      throw new BadRequestException('Từ khóa tìm kiếm phải có ít nhất 2 ký tự.');
    }
    const tuKhoaSdt = tuKhoa.replace(/\s+/g, '');

    const ds = await this.repoBenhNhan.find({
      where: [
        { hoTen: Like(`%${tuKhoa}%`) },
        { soDienThoai: Like(`%${tuKhoaSdt}%`) },
      ],
      take: 20,
      order: { hoTen: 'ASC', id: 'ASC' },
    });

    return ds.map((bn) => this._dinhDangBenhNhan(bn));
  }

  // ---- Sửa hồ sơ bệnh nhân (PATCH /reception/patients/:id) ----
  async suaBenhNhan(id: number, dto: SuaBenhNhanDto) {
    const hoTenMoiNhap = dto.fullName !== undefined ? this._kiemTraHoTen(dto.fullName) : undefined;
    const sdtMoiNhap = dto.phone !== undefined ? this._kiemTraSdt(dto.phone) : undefined;
    const namSinhMoi = dto.birthYear !== undefined ? this._kiemTraNamSinh(dto.birthYear) : undefined;
    const gioiTinhMoi = dto.gender !== undefined ? this._kiemTraGioiTinh(dto.gender) : undefined;

    const bnDaLuu = await this.dataSource.transaction(async (em) => {
      const bn = await em.findOne(BenhNhan, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!bn) throw new NotFoundException('Không tìm thấy hồ sơ bệnh nhân.');

      const hoTenSau = hoTenMoiNhap ?? bn.hoTen;
      const sdtSau = sdtMoiNhap ?? bn.soDienThoai;

      // Kiểm tra trùng (họ tên + SĐT) với hồ sơ khác
      const trung = await em.findOne(BenhNhan, {
        where: { hoTen: hoTenSau, soDienThoai: sdtSau, id: Not(id) },
      });
      if (trung) {
        throw new ConflictException('Đã có hồ sơ khác trùng họ tên và số điện thoại.');
      }

      bn.hoTen = hoTenSau;
      bn.soDienThoai = sdtSau;
      if (dto.birthYear !== undefined) bn.namSinh = namSinhMoi ?? null;
      if (dto.gender !== undefined) bn.gioiTinh = gioiTinhMoi ?? null;

      try {
        await em.save(BenhNhan, bn);
      } catch (err: unknown) {
        if (laLoiTrungDb(err).trung) {
          throw new ConflictException('Đã có hồ sơ khác trùng họ tên và số điện thoại.');
        }
        throw err;
      }

      // Đồng bộ họ tên sang tai_khoan nếu hồ sơ đã gắn tài khoản
      if (bn.taiKhoanId !== null && hoTenMoiNhap !== undefined) {
        await em.update(TaiKhoan, { id: bn.taiKhoanId }, { hoTen: hoTenSau });
      }

      return bn;
    });

    return this._dinhDangBenhNhan(bnDaLuu);
  }

  // ---- Sửa lượt khám chưa khám xong (PATCH /reception/appointments/:id) ----
  async suaLichKham(id: number, dto: SuaLichKhamLeTanDto) {
    const lyDoMoi = dto.reason !== undefined ? this._kiemTraLyDo(dto.reason) : undefined;

    return this.dataSource.transaction(async (em) => {
      const homNay = this.thoiGian.homNay();
      const lichBanDau = await em.findOne(LichHen, { where: { id } });
      if (!lichBanDau) throw new NotFoundException('Không tìm thấy lịch hẹn.');

      // Luôn khóa dòng bác sĩ mới (nếu đổi) hoặc bác sĩ hiện tại TRƯỚC khi khóa lịch
      const bacSiMucTieuId = dto.doctorId ?? lichBanDau.bacSiId;
      await em.findOne(BacSi, {
        where: { id: bacSiMucTieuId },
        lock: { mode: 'pessimistic_write' },
      });

      const lich = await em.findOne(LichHen, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!lich) throw new NotFoundException('Không tìm thấy lịch hẹn.');

      if (lich.trangThai === TrangThaiLichHen.DANG_KHAM) {
        throw new BadRequestException('Bệnh nhân đang được khám, không đổi được.');
      }

      const chuaKhamXong =
        lich.ngayKham >= homNay &&
        (lich.trangThai === TrangThaiLichHen.DA_DAT || lich.trangThai === TrangThaiLichHen.DA_DEN);
      if (!chuaKhamXong) {
        throw new BadRequestException('Chỉ sửa được lượt khám chưa khám xong.');
      }

      if (dto.doctorId !== undefined && dto.doctorId !== lich.bacSiId) {
        const bacSiMoi = await em.findOne(BacSi, {
          where: { id: dto.doctorId },
          relations: { taiKhoan: true },
        });
        if (!bacSiMoi) throw new NotFoundException('Không tìm thấy bác sĩ này.');
        if (bacSiMoi.taiKhoan?.trangThai === TrangThaiTaiKhoan.LOCKED) {
          throw new ConflictException('Bác sĩ này không còn chỗ ở khung giờ này.');
        }

        const gioKhung = chuanHoaGio(lich.gioKham);
        const cacCa = await em.find(LichLamViec, {
          where: { bacSiId: dto.doctorId, ngay: lich.ngayKham, trangThai: TrangThaiCa.LAM },
        });
        const coCaChuaGio = cacCa.some((ca) =>
          sinhKhungGio(ca.gioBatDau, ca.gioKetThuc, ca.thoiLuongPhut).includes(gioKhung),
        );
        if (!coCaChuaGio) {
          throw new ConflictException('Bác sĩ này không còn chỗ ở khung giờ này.');
        }

        const soDaDat = await em.count(LichHen, {
          where: {
            bacSiId: dto.doctorId,
            ngayKham: lich.ngayKham,
            gioKham: gioKhung,
            trangThai: Not(In([TrangThaiLichHen.DA_HUY, TrangThaiLichHen.KHONG_DEN])),
            id: Not(lich.id),
          },
        });
        if (soDaDat >= SUC_CHUA_KHUNG) {
          throw new ConflictException('Bác sĩ này không còn chỗ ở khung giờ này.');
        }

        const soTrung = await em.count(LichHen, {
          where: {
            benhNhanId: lich.benhNhanId,
            ngayKham: lich.ngayKham,
            gioKham: gioKhung,
            trangThai: Not(In([TrangThaiLichHen.DA_HUY, TrangThaiLichHen.KHONG_DEN])),
            id: Not(lich.id),
          },
        });
        if (soTrung > 0) {
          throw new ConflictException('Bệnh nhân đã có một lịch khám khác vào đúng giờ này.');
        }

        lich.bacSiId = dto.doctorId;
      }

      if (dto.reason !== undefined) {
        lich.lyDoKham = lyDoMoi ?? null;
      }

      await em.save(LichHen, lich);

      return {
        id: lich.id,
        doctorId: lich.bacSiId,
        time: chuanHoaGio(lich.gioKham),
        queueNo: lich.soThuTu,
        status: lich.trangThai,
        reason: lich.lyDoKham,
        priorityTime: lich.gioDen ? gioUuTien(lich.gioKham, lich.gioDen) : null,
      };
    });
  }

  // ---- Danh sách lịch bị hủy do bác sĩ nghỉ đột xuất (GET /reception/leave-cancellations) ----
  async layDanhSachHuyDoBacSiNghi(from?: string, to?: string) {
    const tuNgay = from ?? this.thoiGian.homNay();
    if (!laNgayHopLe(tuNgay)) {
      throw new BadRequestException('Ngày bắt đầu không hợp lệ (YYYY-MM-DD).');
    }
    const denNgay = to ?? congNgayChuoi(tuNgay, 7);
    if (!laNgayHopLe(denNgay)) {
      throw new BadRequestException('Ngày kết thúc không hợp lệ (YYYY-MM-DD).');
    }
    if (tuNgay > denNgay) {
      throw new BadRequestException('Ngày bắt đầu không được sau ngày kết thúc.');
    }
    if (tinhKhoangCachNgay(tuNgay, denNgay) > 31) {
      throw new BadRequestException('Khoảng ngày tìm kiếm tối đa 31 ngày.');
    }

    const dsLichHuy = await this.repoLichHen.find({
      where: {
        trangThai: TrangThaiLichHen.DA_HUY,
        ngayKham: Between(tuNgay, denNgay),
        lyDoHuy: Like('Bác sĩ nghỉ%'),
      },
      relations: {
        bacSi: { taiKhoan: true, chuyenKhoa: true },
        benhNhan: true,
      },
      order: { ngayKham: 'ASC', gioKham: 'ASC', id: 'ASC' },
    });
    if (dsLichHuy.length === 0) return [];

    const dsNgay = [...new Set(dsLichHuy.map((lh) => lh.ngayKham))];
    const dsCaLam = await this.repoCa.find({
      where: { ngay: In(dsNgay), trangThai: TrangThaiCa.LAM },
      relations: { bacSi: { taiKhoan: true, chuyenKhoa: true } },
    });

    return dsLichHuy.map((lh) => {
      const chuyenKhoaId = lh.bacSi?.chuyenKhoa?.id;
      const dsGoiYMap = new Map<number, { doctorId: number; fullName: string }>();

      for (const ca of dsCaLam) {
        if (ca.ngay !== lh.ngayKham || ca.bacSiId === lh.bacSiId) continue;
        if (chuyenKhoaId === undefined || ca.bacSi?.chuyenKhoa?.id !== chuyenKhoaId) continue;
        if (ca.bacSi?.taiKhoan?.trangThai !== TrangThaiTaiKhoan.ACTIVE) continue;
        if (!dsGoiYMap.has(ca.bacSiId)) {
          dsGoiYMap.set(ca.bacSiId, {
            doctorId: ca.bacSiId,
            fullName: ca.bacSi.taiKhoan.hoTen,
          });
        }
      }

      return {
        appointmentId: lh.id,
        date: lh.ngayKham,
        time: chuanHoaGio(lh.gioKham),
        doctorId: lh.bacSiId,
        doctorName: lh.bacSi?.taiKhoan?.hoTen ?? '',
        specialty: lh.bacSi?.chuyenKhoa?.tenChuyenKhoa ?? '',
        patient: {
          id: lh.benhNhan?.id ?? lh.benhNhanId,
          fullName: lh.benhNhan?.hoTen ?? '',
          phone: lh.benhNhan?.soDienThoai ?? '',
        },
        hasAccount: (lh.benhNhan?.taiKhoanId ?? null) !== null,
        walkIn: lh.loaiDat === LoaiDat.VANG_LAI,
        queueNo: lh.soThuTu,
        reason: lh.lyDoHuy,
        suggestions: [...dsGoiYMap.values()],
      };
    });
  }

  private async goiYBacSiCungChuyenKhoa(
    em: EntityManager,
    bacSiIdHienTai: number,
    ngay: string,
    gioHienTai: string,
  ): Promise<GoiYBacSi[]> {
    const bacSiHienTai = await em.findOne(BacSi, {
      where: { id: bacSiIdHienTai },
      relations: { chuyenKhoa: true },
    });
    const chuyenKhoaId = bacSiHienTai?.chuyenKhoa?.id;
    if (!chuyenKhoaId) return [];

    const dsCaCungNgay = await em.find(LichLamViec, {
      where: {
        ngay,
        trangThai: TrangThaiCa.LAM,
        bacSiId: Not(bacSiIdHienTai),
      },
      relations: { bacSi: { taiKhoan: true, chuyenKhoa: true } },
    });

    const caTheoBacSi = new Map<number, { hoTen: string; danhSachCa: LichLamViec[] }>();
    for (const ca of dsCaCungNgay) {
      if (ca.bacSi?.chuyenKhoa?.id !== chuyenKhoaId) continue;
      if (ca.bacSi?.taiKhoan?.trangThai !== TrangThaiTaiKhoan.ACTIVE) continue;

      const nhom = caTheoBacSi.get(ca.bacSiId) ?? {
        hoTen: ca.bacSi.taiKhoan.hoTen,
        danhSachCa: [],
      };
      nhom.danhSachCa.push(ca);
      caTheoBacSi.set(ca.bacSiId, nhom);
    }
    if (caTheoBacSi.size === 0) return [];

    const dsIdGoiY = [...caTheoBacSi.keys()];
    const dsLichGoiY = await em.find(LichHen, {
      where: {
        bacSiId: In(dsIdGoiY),
        ngayKham: ngay,
        trangThai: Not(In([TrangThaiLichHen.DA_HUY, TrangThaiLichHen.KHONG_DEN])),
      },
    });

    const bayPhut = gioSangPhut(gioHienTai);
    const ketQua: GoiYBacSi[] = [];
    for (const [doctorId, thongTin] of caTheoBacSi.entries()) {
      const demTheoGio = this._demSoLichTheoGio(
        dsLichGoiY.filter((lh) => lh.bacSiId === doctorId),
      );
      const gioDaTinh = new Set<string>();
      let freeSpots = 0;

      for (const ca of thongTin.danhSachCa) {
        for (const gio of sinhKhungGio(ca.gioBatDau, ca.gioKetThuc, ca.thoiLuongPhut)) {
          if (gioDaTinh.has(gio)) continue;
          gioDaTinh.add(gio);
          if (gioSangPhut(gio) + ca.thoiLuongPhut <= bayPhut) continue;
          freeSpots += Math.max(0, SUC_CHUA_KHUNG - (demTheoGio.get(gio) ?? 0));
        }
      }

      if (freeSpots > 0) {
        ketQua.push({ doctorId, fullName: thongTin.hoTen, freeSpots });
      }
    }

    return ketQua;
  }

  // ---- Chuyển 1 lịch DA_DAT sang DA_DEN (dùng chung cho arrive và vãng lai trùng lịch DA_DAT) ----
  private async _chuyenLichDen(
    em: EntityManager,
    lich: LichHen,
    homNay: string,
    gioHienTai: string,
    lyDoMoi?: string | null,
  ) {
    if (denTreQuaMuc(lich.gioKham, gioHienTai)) {
      throw new ConflictException({
        message: 'Bệnh nhân đến trễ hơn 30 phút so với giờ hẹn. Hãy dời lịch hoặc báo không đến.',
        code: 'DEN_TRE',
      });
    }

    const soThuTu = await this._laySoThuTuTiepTheo(em, homNay);
    lich.gioDen = gioHienTai;
    lich.soThuTu = soThuTu;
    lich.trangThai = TrangThaiLichHen.DA_DEN;
    if (lyDoMoi !== undefined) {
      lich.lyDoKham = lyDoMoi;
    }
    await em.save(LichHen, lich);
  }

  // ---- Tìm khung giờ gần nhất còn chỗ trong các ca LAM của 1 bác sĩ ----
  private async _chonKhungGanNhatCuaBacSi(
    em: EntityManager,
    bacSiId: number,
    ngay: string,
    gioHienTai: string,
    boQuaLichId?: number,
  ): Promise<string | null> {
    const cacCa = await em.find(LichLamViec, {
      where: { bacSiId, ngay, trangThai: TrangThaiCa.LAM },
      order: { gioBatDau: 'ASC', id: 'ASC' },
    });
    if (cacCa.length === 0) return null;

    const dsLichTrongNgay = await em.find(LichHen, {
      where: {
        bacSiId,
        ngayKham: ngay,
        trangThai: Not(In([TrangThaiLichHen.DA_HUY, TrangThaiLichHen.KHONG_DEN])),
        ...(boQuaLichId !== undefined ? { id: Not(boQuaLichId) } : {}),
      },
    });

    const demTheoGio = this._demSoLichTheoGio(dsLichTrongNgay);
    let khungMoi: string | null = null;
    for (const ca of cacCa) {
      const khung = sinhKhungGio(ca.gioBatDau, ca.gioKetThuc, ca.thoiLuongPhut).map((gio) => ({
        gio,
        daDat: demTheoGio.get(gio) ?? 0,
      }));
      const chon = chonKhungGanNhat(khung, gioHienTai, ca.thoiLuongPhut);
      if (chon && (!khungMoi || gioSangPhut(chon) < gioSangPhut(khungMoi))) {
        khungMoi = chon;
      }
    }
    return khungMoi;
  }

  private async _timHoacTaoBenhNhan(
    hoTen: string,
    soDienThoai: string,
    namSinh: number | null,
    gioiTinh: GioiTinh | null,
  ): Promise<BenhNhan> {
    const daCo = await this.repoBenhNhan.findOneBy({ hoTen, soDienThoai });
    if (daCo) return daCo;

    const moi = this.repoBenhNhan.create({
      taiKhoanId: null,
      hoTen,
      soDienThoai,
      namSinh,
      gioiTinh,
      cccd: null,
    });
    try {
      return await this.repoBenhNhan.save(moi);
    } catch (err: unknown) {
      if (laLoiTrungDb(err).trung) {
        return await this.repoBenhNhan.findOneByOrFail({ hoTen, soDienThoai });
      }
      throw err;
    }
  }

  // ---- Khóa bác sĩ trước rồi mới đọc và khóa lịch hẹn ----
  private async _docVaKhoaLich(em: EntityManager, lichId: number): Promise<LichHen> {
    const lichBanDau = await em.findOne(LichHen, { where: { id: lichId } });
    if (!lichBanDau) throw new NotFoundException('Không tìm thấy lịch hẹn.');

    await em.findOne(BacSi, {
      where: { id: lichBanDau.bacSiId },
      lock: { mode: 'pessimistic_write' },
    });

    const lich = await em.findOne(LichHen, {
      where: { id: lichId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!lich) throw new NotFoundException('Không tìm thấy lịch hẹn.');
    return lich;
  }

  private async _laySoThuTuTiepTheo(em: EntityManager, ngay: string): Promise<number> {
    const lichLonNhat = await em.findOne(LichHen, {
      where: { ngayKham: ngay, soThuTu: Not(IsNull()) },
      order: { soThuTu: 'DESC' },
    });
    const maxDb = lichLonNhat?.soThuTu ?? 0;
    const maxDaCap = this.sttCaoNhatTheoNgay.get(ngay) ?? 0;
    return Math.max(maxDb, maxDaCap) + 1;
  }

  private _ghiNhanSttDaCap(ngay: string, soThuTu: number | null | undefined) {
    if (!soThuTu) return;
    const hienTai = this.sttCaoNhatTheoNgay.get(ngay) ?? 0;
    if (soThuTu > hienTai) {
      this.sttCaoNhatTheoNgay.set(ngay, soThuTu);
    }
  }

  private _demSoLichTheoGio(dsLich: LichHen[]): Map<string, number> {
    const dem = new Map<string, number>();
    for (const lh of dsLich) {
      const gio = chuanHoaGio(lh.gioKham);
      dem.set(gio, (dem.get(gio) ?? 0) + 1);
    }
    return dem;
  }

  private async _chayCoThuLaiStt<T>(tacVu: () => Promise<T>): Promise<T> {
    for (let lan = 1; lan <= SO_LAN_THU_LAI_STT; lan++) {
      try {
        return await tacVu();
      } catch (err: unknown) {
        const { trung, message } = laLoiTrungDb(err);
        const laTrungStt = trung && !message.includes('uq_bn_gio');
        if (!laTrungStt) throw err;
        if (lan === SO_LAN_THU_LAI_STT) {
          throw new ConflictException('Hệ thống đang bận, vui lòng thử lại.');
        }
      }
    }
    throw new ConflictException('Hệ thống đang bận, vui lòng thử lại.');
  }

  private _kiemTraHoTen(raw: string): string {
    const ten = lamSachTen(raw ?? '');
    if (ten.length < 2) {
      throw new BadRequestException('Vui lòng nhập họ và tên bệnh nhân.');
    }
    if (ten.length > 100) {
      throw new BadRequestException('Họ và tên quá dài (tối đa 100 ký tự).');
    }
    return ten;
  }

  private _kiemTraSdt(raw: string): string {
    const sdt = chuanHoaSdt(raw ?? '');
    if (!/^0\d{9}$/.test(sdt)) {
      throw new BadRequestException('Số điện thoại phải có 10 chữ số và bắt đầu bằng số 0.');
    }
    return sdt;
  }

  private _kiemTraNamSinh(raw?: number | null): number | null {
    if (raw === undefined || raw === null) return null;
    const namHienTai = this.thoiGian.bayGio().getFullYear();
    if (!Number.isInteger(raw) || raw < 1900 || raw > namHienTai) {
      throw new BadRequestException('Năm sinh chưa hợp lệ.');
    }
    return raw;
  }

  private _kiemTraGioiTinh(raw?: GioiTinh | string | null): GioiTinh | null {
    if (raw === undefined || raw === null) return null;
    if (raw !== GioiTinh.NAM && raw !== GioiTinh.NU) {
      throw new BadRequestException('Giới tính phải là NAM hoặc NU.');
    }
    return raw;
  }

  private _kiemTraLyDo(raw?: string | null): string | null {
    if (raw === undefined || raw === null) return null;
    const lyDo = raw.trim();
    if (lyDo.length > 255) {
      throw new BadRequestException('Lý do khám quá dài (tối đa 255 ký tự).');
    }
    return lyDo || null;
  }

  private _dinhDangBenhNhan(bn: BenhNhan) {
    return {
      id: bn.id,
      fullName: bn.hoTen,
      phone: bn.soDienThoai,
      birthYear: bn.namSinh,
      gender: bn.gioiTinh,
      hasAccount: bn.taiKhoanId !== null,
    };
  }
}
