import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, LessThan, Repository } from 'typeorm';
import { LichHen, LoaiDat, TrangThaiLichHen } from '../lich-hen/lich-hen.entity.js';
import { BacSi } from '../bac-si/bac-si.entity.js';
import { PhieuKham } from '../phieu-kham/phieu-kham.entity.js';
import { DonThuoc, TrangThaiDonThuoc } from '../don-thuoc/don-thuoc.entity.js';
import { ChiTietDonThuoc } from '../chi-tiet-don-thuoc/chi-tiet-don-thuoc.entity.js';
import { HinhThucThanhToan, HoaDon, TrangThaiHoaDon } from '../hoa-don/hoa-don.entity.js';
import { Thuoc } from '../thuoc/thuoc.entity.js';
import {
  chuanHoaGio,
  gioSangPhut,
  gioUuTien,
  laNgayHopLe,
  sapXepHangDoi,
} from '../dung-chung/quy-tac-lich.js';
import {
  layLuaChonTaiKham,
  tinhNgayTaiKham,
  type LuaChonTaiKham,
} from '../dung-chung/quy-tac-tai-kham.js';
import { ThoiGianService } from '../dung-chung/thoi-gian.service.js';
import { DongDonThuocDto, KetThucKhamDto, SuaBenhAnDto } from './kham-benh.dto.js';

const DO_DAI_O_TOI_DA = 2000;
const SO_LUONG_THUOC_TOI_DA = 99;
const SO_DONG_DON_TOI_DA = 30;
const CAC_LUA_CHON_TAI_KHAM: ReadonlyArray<LuaChonTaiKham> = ['none', '1w', '2w', '1m'];

function laLoiTrungDb(err: unknown): boolean {
  const loiDb = err as {
    code?: string;
    errno?: number;
    driverError?: { code?: string; errno?: number };
  };
  const code = loiDb?.code ?? loiDb?.driverError?.code;
  const errno = loiDb?.errno ?? loiDb?.driverError?.errno;
  return code === 'ER_DUP_ENTRY' || errno === 1062;
}

@Injectable()
export class KhamBenhService {
  constructor(
    @InjectRepository(LichHen) private readonly repoLichHen: Repository<LichHen>,
    @InjectRepository(BacSi) private readonly repoBacSi: Repository<BacSi>,
    @InjectRepository(Thuoc) private readonly repoThuoc: Repository<Thuoc>,
    private readonly thoiGian: ThoiGianService,
    private readonly dataSource: DataSource,
  ) { }

  async layHangCho(taiKhoanId: number) {
    const bacSi = await this._timHoSoBacSi(taiKhoanId);
    const homNay = this.thoiGian.homNay();
    const gioHienTai = this.thoiGian.gioHienTai();

    const dsLich = await this.repoLichHen.find({
      where: {
        bacSiId: bacSi.id,
        ngayKham: homNay,
        trangThai: TrangThaiLichHen.DA_DEN,
      },
      relations: { benhNhan: true },
    });
    if (dsLich.length === 0) return [];

    const dsSapXep = sapXepHangDoi(
      dsLich.map((lh) => ({
        lh,
        gioKham: lh.gioKham,
        gioDen: lh.gioDen ?? lh.gioKham,
        soThuTu: lh.soThuTu ?? 0,
      })),
    );

    const dsBenhNhanId = [...new Set(dsSapXep.map((x) => x.lh.benhNhanId))];
    const dsLanKhamCu = await this.repoLichHen.find({
      where: {
        benhNhanId: In(dsBenhNhanId),
        trangThai: TrangThaiLichHen.DA_KHAM,
        ngayKham: LessThan(homNay),
      },
      relations: {
        bacSi: { taiKhoan: true, chuyenKhoa: true },
        phieuKham: true,
      },
      order: { ngayKham: 'DESC', gioKham: 'DESC', id: 'DESC' },
    });

    const lanKhamCuMap = new Map<
      number,
      { date: string; doctorName: string; specialty: string; diagnosis: string | null }
    >();
    for (const cu of dsLanKhamCu) {
      if (lanKhamCuMap.has(cu.benhNhanId) || !cu.phieuKham) continue;
      lanKhamCuMap.set(cu.benhNhanId, {
        date: cu.ngayKham,
        doctorName: cu.bacSi?.taiKhoan?.hoTen ?? '',
        specialty: cu.bacSi?.chuyenKhoa?.tenChuyenKhoa ?? '',
        diagnosis: cu.phieuKham.chanDoan,
      });
    }

    const gioHienTaiPhut = gioSangPhut(gioHienTai);
    return dsSapXep.map(({ lh, gioDen }) => {
      const priorityTime = gioUuTien(lh.gioKham, gioDen);
      return {
        id: lh.id,
        queueNo: lh.soThuTu,
        patient: {
          id: lh.benhNhan?.id ?? lh.benhNhanId,
          fullName: lh.benhNhan?.hoTen ?? '',
          phone: lh.benhNhan?.soDienThoai ?? '',
          birthYear: lh.benhNhan?.namSinh ?? null,
          gender: lh.benhNhan?.gioiTinh ?? null,
        },
        time: chuanHoaGio(lh.gioKham),
        arrivedAt: lh.gioDen ? chuanHoaGio(lh.gioDen) : null,
        priorityTime,
        waiting: gioSangPhut(priorityTime) > gioHienTaiPhut,
        reason: lh.lyDoKham,
        walkIn: lh.loaiDat === LoaiDat.VANG_LAI,
        lastVisit: lanKhamCuMap.get(lh.benhNhanId) ?? null,
      };
    });
  }

  async layDanhMucThuoc(taiKhoanId: number) {
    await this._timHoSoBacSi(taiKhoanId);
    const dsThuoc = await this.repoThuoc.find({
      where: { conBan: true },
      order: { tenThuoc: 'ASC', id: 'ASC' },
    });

    return dsThuoc.map((t) => ({
      id: t.id,
      name: t.tenThuoc,
      unit: t.donVi,
      price: t.gia,
    }));
  }

  async ketThucKham(lichHenId: number, dto: KetThucKhamDto, taiKhoanId: number) {
    const bacSi = await this._timHoSoBacSi(taiKhoanId);
    const homNay = this.thoiGian.homNay();

    return this.dataSource.transaction(async (em) => {
      const lich = await em.findOne(LichHen, {
        where: { id: lichHenId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!lich || lich.bacSiId !== bacSi.id) {
        throw new NotFoundException('Không tìm thấy bệnh nhân này trong danh sách khám của bạn.');
      }

      if (lich.trangThai !== TrangThaiLichHen.DA_DEN) {
        throw new BadRequestException('Chỉ kết thúc khám được cho bệnh nhân đang chờ khám.');
      }
      if (lich.ngayKham !== homNay) {
        throw new BadRequestException('Chỉ khám được bệnh nhân của hôm nay.');
      }

      // 3. Chặn lập phiếu/hóa đơn 2 lần
      const daCoPhieu = await em.findOne(PhieuKham, { where: { lichHenId } });
      if (daCoPhieu) {
        throw new ConflictException('Lượt khám này đã có hóa đơn.');
      }

      // Kiểm tra đầu vào bệnh án và đơn thuốc
      const { trieuChung, chanDoan, luaChon } = this._kiemTraBenhAn(
        dto.symptom,
        dto.diagnosis,
        dto.recheck,
      );
      const dongThuoc = dto.lines ?? [];
      if (dongThuoc.length > SO_DONG_DON_TOI_DA) {
        throw new BadRequestException(`Đơn thuốc tối đa ${SO_DONG_DON_TOI_DA} dòng.`);
      }

      const dsChiTietDaKiemTra = await this._kiemTraDongThuoc(em, dongThuoc);

      // 4. Tạo phiếu khám
      const ngayTaiKham = tinhNgayTaiKham(lich.ngayKham, luaChon);
      const phieuMoi = em.create(PhieuKham, {
        lichHenId: lich.id,
        trieuChung,
        chanDoan,
        ketQuaKham: null,
        ngayTaiKham,
      });

      let phieuKham: PhieuKham;
      try {
        phieuKham = await em.save(PhieuKham, phieuMoi);
      } catch (err: unknown) {
        if (laLoiTrungDb(err)) {
          throw new ConflictException('Lượt khám này đã có hóa đơn.');
        }
        throw err;
      }

      // 5. Có kê thuốc thì tạo đơn thuốc (CHO_XU_LY) và chụp đơn giá thuốc lúc này
      let donThuoc: DonThuoc | null = null;
      if (dsChiTietDaKiemTra.length > 0) {
        donThuoc = await em.save(
          DonThuoc,
          em.create(DonThuoc, {
            phieuKhamId: phieuKham.id,
            tongTienThuoc: 0,
            trangThai: TrangThaiDonThuoc.CHO_XU_LY,
            duocSiId: null,
            ngayTinhTien: null,
            ngayGiao: null,
          }),
        );

        const dsChiTiet = dsChiTietDaKiemTra.map((item) =>
          em.create(ChiTietDonThuoc, {
            donThuocId: donThuoc!.id,
            thuocId: item.thuoc.id,
            soLuong: item.qty,
            cachDung: item.usage,
            donGia: item.thuoc.gia,
          }),
        );
        await em.save(ChiTietDonThuoc, dsChiTiet);
      }

      // 6. Tạo hóa đơn với tiền khám chụp lại từ bác sĩ lúc khám
      const hoaDon = await em.save(
        HoaDon,
        em.create(HoaDon, {
          phieuKhamId: phieuKham.id,
          tienKham: bacSi.giaKham,
          tienThuoc: 0,
          tongTien: bacSi.giaKham,
          hinhThucThanhToan: HinhThucThanhToan.TIEN_MAT,
          trangThai: TrangThaiHoaDon.CHO_THANH_TOAN,
          ngayThanhToan: null,
          thuNganId: null,
        }),
      );

      // 7. Đổi lịch hẹn sang DA_KHAM
      lich.trangThai = TrangThaiLichHen.DA_KHAM;
      await em.save(LichHen, lich);

      return {
        appointmentId: lich.id,
        recordId: phieuKham.id,
        status: TrangThaiLichHen.DA_KHAM,
        prescriptionId: donThuoc?.id ?? null,
        invoiceId: hoaDon.id,
        visitFee: bacSi.giaKham,
        recheckDate: phieuKham.ngayTaiKham,
      };
    });
  }

  // ---- Danh sách đã khám của bác sĩ (GET /doctor/done?date=&q=) ----
  async layDanhSachDaKham(taiKhoanId: number, date?: string, q?: string) {
    const bacSi = await this._timHoSoBacSi(taiKhoanId);
    const homNay = this.thoiGian.homNay();

    if (date !== undefined && !laNgayHopLe(date)) {
      throw new BadRequestException('Ngày không hợp lệ (YYYY-MM-DD).');
    }
    const ngayCanXem = date ?? homNay;

    let tuKhoa = '';
    if (q !== undefined && q.trim() !== '') {
      tuKhoa = q.trim().replace(/\s+/g, ' ');
      if (tuKhoa.length < 2) {
        throw new BadRequestException('Từ khóa tìm kiếm phải có ít nhất 2 ký tự.');
      }
    }

    const dsLich = await this.repoLichHen.find({
      where: {
        bacSiId: bacSi.id,
        ngayKham: ngayCanXem,
        trangThai: TrangThaiLichHen.DA_KHAM,
      },
      relations: {
        benhNhan: true,
        phieuKham: {
          donThuoc: {
            danhSachChiTiet: {
              thuoc: true,
            },
          },
        },
      },
      order: { soThuTu: 'ASC', id: 'ASC' },
    });

    const dsDaLoc = tuKhoa
      ? dsLich.filter((lh) => {
        const ten = lh.benhNhan?.hoTen?.toLowerCase() ?? '';
        const sdt = lh.benhNhan?.soDienThoai ?? '';
        const tuKhoaSdt = tuKhoa.replace(/\s+/g, '');
        return ten.includes(tuKhoa.toLowerCase()) || sdt.includes(tuKhoaSdt);
      })
      : dsLich;

    dsDaLoc.sort((a, b) => (a.soThuTu ?? 0) - (b.soThuTu ?? 0) || a.id - b.id);

    return dsDaLoc.map((lh) => {
      const pk = lh.phieuKham;
      const ngayTaiKham = pk?.ngayTaiKham ?? null;
      const dsChiTiet = pk?.donThuoc?.danhSachChiTiet ?? [];

      return {
        id: lh.id,
        queueNo: lh.soThuTu,
        patient: {
          id: lh.benhNhan?.id ?? lh.benhNhanId,
          fullName: lh.benhNhan?.hoTen ?? '',
          phone: lh.benhNhan?.soDienThoai ?? '',
        },
        date: lh.ngayKham,
        time: chuanHoaGio(lh.gioKham),
        symptom: pk?.trieuChung ?? '',
        diagnosis: pk?.chanDoan ?? '',
        recheck: layLuaChonTaiKham(lh.ngayKham, ngayTaiKham),
        recheckDate: ngayTaiKham,
        lines: dsChiTiet.map((ct) => ({
          medicineId: ct.thuocId,
          name: ct.thuoc?.tenThuoc ?? '',
          unit: ct.thuoc?.donVi ?? '',
          qty: ct.soLuong,
          usage: ct.cachDung,
        })),
        canEdit: lh.ngayKham === homNay,
      };
    });
  }

  // ---- Sửa bệnh án trong ngày khám (PATCH /doctor/appointments/:id/record) ----
  async suaBenhAn(lichHenId: number, dto: SuaBenhAnDto, taiKhoanId: number) {
    const bacSi = await this._timHoSoBacSi(taiKhoanId);
    const homNay = this.thoiGian.homNay();

    return this.dataSource.transaction(async (em) => {
      const lich = await em.findOne(LichHen, {
        where: { id: lichHenId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!lich || lich.bacSiId !== bacSi.id) {
        throw new NotFoundException('Không tìm thấy bệnh nhân này trong danh sách khám của bạn.');
      }
      if (lich.trangThai !== TrangThaiLichHen.DA_KHAM) {
        throw new BadRequestException('Chỉ sửa được bệnh án của bệnh nhân đã khám xong.');
      }
      if (lich.ngayKham !== homNay) {
        throw new BadRequestException('Chỉ sửa được bệnh án trong ngày khám.');
      }

      const { trieuChung, chanDoan, luaChon } = this._kiemTraBenhAn(
        dto.symptom,
        dto.diagnosis,
        dto.recheck,
      );

      const phieuKham = await em.findOne(PhieuKham, {
        where: { lichHenId: lich.id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!phieuKham) {
        throw new NotFoundException('Không tìm thấy phiếu khám.');
      }

      phieuKham.trieuChung = trieuChung;
      phieuKham.chanDoan = chanDoan;
      phieuKham.ngayTaiKham = tinhNgayTaiKham(lich.ngayKham, luaChon);
      await em.save(PhieuKham, phieuKham);

      return {
        appointmentId: lich.id,
        symptom: phieuKham.trieuChung,
        diagnosis: phieuKham.chanDoan,
        recheck: luaChon,
        recheckDate: phieuKham.ngayTaiKham,
      };
    });
  }

  private async _timHoSoBacSi(taiKhoanId: number): Promise<BacSi> {
    const bacSi = await this.repoBacSi.findOne({
      where: { taiKhoan: { id: taiKhoanId } },
    });
    if (!bacSi) {
      throw new ForbiddenException('Tài khoản này chưa được gắn với hồ sơ bác sĩ.');
    }
    return bacSi;
  }

  private _kiemTraBenhAn(symptom: string, diagnosis: string, recheck?: string) {
    const trieuChung = (symptom ?? '').trim();
    const chanDoan = (diagnosis ?? '').trim();
    if (!trieuChung) throw new BadRequestException('Vui lòng nhập triệu chứng.');
    if (!chanDoan) throw new BadRequestException('Vui lòng nhập chẩn đoán / kết quả khám.');
    if (symptom.length > DO_DAI_O_TOI_DA || diagnosis.length > DO_DAI_O_TOI_DA) {
      throw new BadRequestException(`Nội dung quá dài (tối đa ${DO_DAI_O_TOI_DA} ký tự mỗi ô).`);
    }

    const luaChon = (recheck ?? 'none') as LuaChonTaiKham;
    if (!CAC_LUA_CHON_TAI_KHAM.includes(luaChon)) {
      throw new BadRequestException('Lựa chọn tái khám không hợp lệ.');
    }

    return { trieuChung, chanDoan, luaChon };
  }

  private async _kiemTraDongThuoc(
    em: { find: (entity: typeof Thuoc, opts: { where: { id: ReturnType<typeof In> } }) => Promise<Thuoc[]> },
    dongThuoc: DongDonThuocDto[],
  ) {
    if (dongThuoc.length === 0) return [];

    const dsThuocId = [...new Set(dongThuoc.map((d) => d.medicineId))];
    const dsThuoc = await em.find(Thuoc, { where: { id: In(dsThuocId) } });
    const thuocMap = new Map(dsThuoc.map((t) => [t.id, t]));

    const daThay = new Set<number>();
    const ketQua: Array<{ thuoc: Thuoc; qty: number; usage: string | null }> = [];

    for (const dong of dongThuoc) {
      const thuoc = thuocMap.get(dong.medicineId);
      if (!thuoc) {
        throw new BadRequestException('Có thuốc không còn trong danh mục.');
      }
      if (!thuoc.conBan) {
        throw new BadRequestException(`Thuốc "${thuoc.tenThuoc}" đã ngừng bán, không kê được.`);
      }
      if (!Number.isInteger(dong.qty) || dong.qty < 1 || dong.qty > SO_LUONG_THUOC_TOI_DA) {
        throw new BadRequestException(
          `Số lượng thuốc "${thuoc.tenThuoc}" phải từ 1 đến ${SO_LUONG_THUOC_TOI_DA}.`,
        );
      }
      if (daThay.has(thuoc.id)) {
        throw new BadRequestException(`Thuốc "${thuoc.tenThuoc}" bị kê 2 lần. Hãy gộp thành 1 dòng.`);
      }
      daThay.add(thuoc.id);

      const cachDung = dong.usage?.trim() || null;
      if (cachDung && cachDung.length > 255) {
        throw new BadRequestException('Cách dùng thuốc quá dài (tối đa 255 ký tự).');
      }

      ketQua.push({ thuoc, qty: dong.qty, usage: cachDung });
    }

    return ketQua;
  }
}
