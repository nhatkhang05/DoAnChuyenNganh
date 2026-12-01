import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import {
  DataSource,
  EntityManager,
  In,
  Like,
  MoreThanOrEqual,
  Repository,
} from 'typeorm';
import { TaiKhoan, TrangThaiTaiKhoan } from '../tai-khoan/tai-khoan.entity.js';
import { VaiTro } from '../vai-tro/vai-tro.entity.js';
import { BacSi } from '../bac-si/bac-si.entity.js';
import { ChuyenKhoa } from '../chuyen-khoa/chuyen-khoa.entity.js';
import { BenhNhan } from '../benh-nhan/benh-nhan.entity.js';
import { LichHen, TrangThaiLichHen } from '../lich-hen/lich-hen.entity.js';
import { LichLamViec } from '../lich-lam-viec/lich-lam-viec.entity.js';
import { DonThuoc } from '../don-thuoc/don-thuoc.entity.js';
import { HoaDon } from '../hoa-don/hoa-don.entity.js';
import { ThongBao } from '../thong-bao/thong-bao.entity.js';
import { OtpCode } from '../otp-code/otp-code.entity.js';
import { ThoiGianService } from '../dung-chung/thoi-gian.service.js';
import { CapNhatBacSiDto, TaoTaiKhoanNhanVienDto } from './quan-tri.dto.js';
import { boDau, laLoiTrungDb, lamSachTen } from './quan-tri-tien-ich.js';

const BCRYPT_ROUNDS = 10;
const MAT_KHAU_MAC_DINH = '123456';
const TAT_CA_VAI_TRO = ['BENH_NHAN', 'LE_TAN', 'BAC_SI', 'DUOC_SI', 'THU_NGAN', 'ADMIN'] as const;
const VAI_TRO_NHAN_VIEN = ['LE_TAN', 'BAC_SI', 'DUOC_SI', 'THU_NGAN'] as const;

function boTienToBacSi(s: string): string {
  return lamSachTen(s.replace(/^BS\.?\s*/i, ''));
}

export interface ThongKeSuDungTaiKhoan {
  soLichBenhNhan?: number;
  soLichBacSi?: number;
  soDonDuocSi?: number;
  soHoaDonThuNgan?: number;
  lanDangNhapCuoi?: Date | null;
}

/**
 * Hàm dùng chung tính quyền xóa tài khoản cho cả danh sách và thao tác xóa đơn lẻ.
 */
export function tinhQuyenXoa(
  maVaiTro: string,
  dem: ThongKeSuDungTaiKhoan,
): { canDelete: boolean; deleteReason: string } {
  if (maVaiTro === 'ADMIN') {
    return { canDelete: false, deleteReason: 'Không xóa tài khoản quản trị viên.' };
  }
  if (maVaiTro === 'BENH_NHAN') {
    const n = dem.soLichBenhNhan ?? 0;
    if (n > 0) {
      return { canDelete: false, deleteReason: `Đã có ${n} lượt đặt lịch/khám, chỉ có thể khóa.` };
    }
  }
  if (maVaiTro === 'BAC_SI') {
    const n = dem.soLichBacSi ?? 0;
    if (n > 0) {
      return { canDelete: false, deleteReason: `Đã có ${n} lịch hẹn, chỉ có thể khóa.` };
    }
  }
  if (maVaiTro === 'DUOC_SI') {
    const n = dem.soDonDuocSi ?? 0;
    if (n > 0) {
      return { canDelete: false, deleteReason: `Đã xử lý ${n} đơn thuốc, chỉ có thể khóa.` };
    }
  }
  if (maVaiTro === 'THU_NGAN') {
    const n = dem.soHoaDonThuNgan ?? 0;
    if (n > 0) {
      return { canDelete: false, deleteReason: `Đã thu ${n} hóa đơn, chỉ có thể khóa.` };
    }
  }
  if (maVaiTro === 'LE_TAN' && dem.lanDangNhapCuoi) {
    return { canDelete: false, deleteReason: 'Đã từng đăng nhập làm việc, chỉ có thể khóa.' };
  }
  return { canDelete: true, deleteReason: 'Chưa có dữ liệu nào, có thể xóa.' };
}

@Injectable()
export class QuanTriTaiKhoanService {
  constructor(
    @InjectRepository(TaiKhoan) private readonly repoTaiKhoan: Repository<TaiKhoan>,
    @InjectRepository(VaiTro) private readonly repoVaiTro: Repository<VaiTro>,
    @InjectRepository(ChuyenKhoa) private readonly repoChuyenKhoa: Repository<ChuyenKhoa>,
    @InjectRepository(LichHen) private readonly repoLichHen: Repository<LichHen>,
    @InjectRepository(DonThuoc) private readonly repoDonThuoc: Repository<DonThuoc>,
    @InjectRepository(HoaDon) private readonly repoHoaDon: Repository<HoaDon>,
    private readonly thoiGian: ThoiGianService,
    private readonly dataSource: DataSource,
  ) { }

  // ---- Danh sách tài khoản (GET /admin/accounts?role=&q=) ----
  async layDanhSach(role?: string, q?: string) {
    if (role !== undefined && !TAT_CA_VAI_TRO.includes(role as (typeof TAT_CA_VAI_TRO)[number])) {
      throw new BadRequestException('Vai trò không hợp lệ.');
    }

    const tatCa = await this.repoTaiKhoan.find({
      relations: {
        vaiTro: true,
        bacSi: { chuyenKhoa: true },
        benhNhan: true,
      },
    });

    const tuKhoa = q ? boDau(q.trim()).toLowerCase() : '';
    const daLoc = tatCa.filter((tk) => {
      const maVaiTro = tk.vaiTro?.maVaiTro ?? '';
      if (role && maVaiTro !== role) return false;
      if (tuKhoa) {
        const khopTen = boDau(tk.hoTen).toLowerCase().includes(tuKhoa);
        const khopUser = boDau(tk.tenDangNhap).toLowerCase().includes(tuKhoa);
        const khopEmail = boDau(tk.email).toLowerCase().includes(tuKhoa);
        if (!khopTen && !khopUser && !khopEmail) return false;
      }
      return true;
    });

    if (daLoc.length === 0) return [];

    // Đếm dữ liệu bằng các truy vấn GROUP BY gộp theo từng bảng
    const bnIds = daLoc
      .filter((t) => t.vaiTro?.maVaiTro === 'BENH_NHAN' && t.benhNhan?.id)
      .map((t) => t.benhNhan.id);
    const bsIds = daLoc
      .filter((t) => t.vaiTro?.maVaiTro === 'BAC_SI' && t.bacSi?.id)
      .map((t) => t.bacSi.id);
    const dsIds = daLoc.filter((t) => t.vaiTro?.maVaiTro === 'DUOC_SI').map((t) => t.id);
    const tnIds = daLoc.filter((t) => t.vaiTro?.maVaiTro === 'THU_NGAN').map((t) => t.id);

    const [demBnMap, demBsMap, demDsMap, demTnMap] = await Promise.all([
      this._demTheoNhom(this.repoLichHen, 'lh', 'lh.benhNhanId', bnIds),
      this._demTheoNhom(this.repoLichHen, 'lh', 'lh.bacSiId', bsIds),
      this._demTheoNhom(this.repoDonThuoc, 'dt', 'dt.duocSiId', dsIds),
      this._demTheoNhom(this.repoHoaDon, 'hd', 'hd.thuNganId', tnIds),
    ]);

    daLoc.sort((a, b) => {
      const vt = (a.vaiTro?.maVaiTro ?? '').localeCompare(b.vaiTro?.maVaiTro ?? '');
      if (vt !== 0) return vt;
      return a.hoTen.localeCompare(b.hoTen, 'vi') || a.id - b.id;
    });

    return daLoc.map((tk) => {
      const maVaiTro = tk.vaiTro?.maVaiTro ?? '';
      const quyenXoa = tinhQuyenXoa(maVaiTro, {
        soLichBenhNhan: tk.benhNhan?.id ? (demBnMap.get(tk.benhNhan.id) ?? 0) : 0,
        soLichBacSi: tk.bacSi?.id ? (demBsMap.get(tk.bacSi.id) ?? 0) : 0,
        soDonDuocSi: demDsMap.get(tk.id) ?? 0,
        soHoaDonThuNgan: demTnMap.get(tk.id) ?? 0,
        lanDangNhapCuoi: tk.lanDangNhapCuoi,
      });

      return this._dinhDangTaiKhoan(tk, quyenXoa);
    });
  }

  // ---- Gợi ý tên đăng nhập bác sĩ (GET /admin/accounts/suggest-username?name=) ----
  async goiYTenDangNhap(name?: string) {
    const tuCuoi = boDau(boTienToBacSi(name ?? ''))
      .toLowerCase()
      .split(' ')
      .pop() ?? '';
    const base = `bacsi.${tuCuoi.replace(/[^a-z0-9]/g, '')}`.slice(0, 26);

    const dsTrung = await this.repoTaiKhoan.find({
      where: { tenDangNhap: Like(`${base}%`) },
      select: { id: true, tenDangNhap: true },
    });
    const daDung = new Set(dsTrung.map((t) => t.tenDangNhap.toLowerCase()));

    let ungVien = base;
    for (let n = 2; daDung.has(ungVien); n++) {
      ungVien = `${base}${n}`;
    }
    return { username: ungVien };
  }

  // ---- Tạo tài khoản nhân viên (POST /admin/accounts) ----
  async taoTaiKhoan(dto: TaoTaiKhoanNhanVienDto) {
    if (!VAI_TRO_NHAN_VIEN.includes(dto.role as (typeof VAI_TRO_NHAN_VIEN)[number])) {
      throw new BadRequestException('Vai trò không hợp lệ.');
    }

    const hoTen = boTienToBacSi(dto.fullName ?? '');
    if (hoTen.length < 2) {
      throw new BadRequestException('Vui lòng nhập họ và tên nhân viên.');
    }
    if (hoTen.length > 100) {
      throw new BadRequestException('Họ và tên nhân viên tối đa 100 ký tự.');
    }

    const tenDangNhap = (dto.username ?? '').trim().toLowerCase();
    if (!/^[a-z0-9._]{4,30}$/.test(tenDangNhap)) {
      throw new BadRequestException(
        'Tên đăng nhập gồm 4-30 ký tự: chữ thường không dấu, số, dấu chấm hoặc gạch dưới.',
      );
    }

    const email = (dto.email ?? '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 100) {
      throw new BadRequestException('Địa chỉ Gmail chưa đúng định dạng.');
    }

    if (await this.repoTaiKhoan.existsBy({ tenDangNhap })) {
      throw new ConflictException('Tên đăng nhập này đã tồn tại.');
    }
    if (await this.repoTaiKhoan.existsBy({ email })) {
      throw new ConflictException('Gmail này đã được dùng cho tài khoản khác.');
    }

    let chuyenKhoa: ChuyenKhoa | null = null;
    let hoSoBs: {
      giaKham: number;
      hocVi: string | null;
      chucVu: string | null;
      theManh: string | null;
      soNamKinhNghiem: number | null;
      gioiThieu: string | null;
    } | null = null;

    if (dto.role === 'BAC_SI') {
      const tenChuyenKhoa = dto.specialty?.trim() ?? '';
      chuyenKhoa = tenChuyenKhoa
        ? await this.repoChuyenKhoa.findOne({ where: { tenChuyenKhoa, hoatDong: true } })
        : null;
      if (!chuyenKhoa) {
        throw new BadRequestException('Vui lòng chọn chuyên khoa của bác sĩ.');
      }

      if (dto.price === undefined || !Number.isInteger(dto.price) || dto.price < 0 || dto.price > 100_000_000) {
        throw new BadRequestException('Tiền khám phải là số nguyên từ 0 đến 100.000.000.');
      }

      hoSoBs = {
        giaKham: dto.price,
        ...this._kiemTraHoSoChuyenMon(dto),
      };
    }

    const vaiTro = await this.repoVaiTro.findOneByOrFail({ maVaiTro: dto.role });
    const matKhauHash = await bcrypt.hash(MAT_KHAU_MAC_DINH, BCRYPT_ROUNDS);

    const ketQua = await this.dataSource.transaction(async (em) => {
      const tkMoi = em.create(TaiKhoan, {
        vaiTroId: vaiTro.id,
        tenDangNhap,
        matKhauHash,
        email,
        hoTen,
        trangThai: TrangThaiTaiKhoan.ACTIVE,
        lanDangNhapCuoi: null,
      });

      let tkDaLuu: TaiKhoan;
      try {
        tkDaLuu = await em.save(TaiKhoan, tkMoi);
      } catch (err: unknown) {
        const { trung, message } = laLoiTrungDb(err);
        if (trung) {
          if (message.includes('email')) {
            throw new ConflictException('Gmail này đã được dùng cho tài khoản khác.');
          }
          throw new ConflictException('Tên đăng nhập này đã tồn tại.');
        }
        throw err;
      }

      tkDaLuu.vaiTro = vaiTro;

      if (dto.role === 'BAC_SI' && chuyenKhoa && hoSoBs) {
        const bsMoi = em.create(BacSi, {
          taiKhoan: tkDaLuu,
          chuyenKhoa,
          ...hoSoBs,
        });
        const bsDaLuu = await em.save(BacSi, bsMoi);
        bsDaLuu.chuyenKhoa = chuyenKhoa;
        tkDaLuu.bacSi = bsDaLuu;
      }

      return tkDaLuu;
    });

    return this._dinhDangTaiKhoan(ketQua, {
      canDelete: true,
      deleteReason: 'Chưa có dữ liệu nào, có thể xóa.',
    });
  }

  // ---- Khóa / mở khóa tài khoản (POST /admin/accounts/:id/lock) ----
  async khoaMoKhoa(id: number, adminTaiKhoanId: number) {
    return this.dataSource.transaction(async (em) => {
      const tkBanDau = await em.findOne(TaiKhoan, {
        where: { id },
        relations: { vaiTro: true, bacSi: true },
      });
      if (!tkBanDau) throw new NotFoundException('Không tìm thấy tài khoản.');
      if (tkBanDau.id === adminTaiKhoanId) {
        throw new BadRequestException('Bạn không thể tự khóa tài khoản của mình.');
      }
      if (tkBanDau.vaiTro?.maVaiTro === 'ADMIN') {
        throw new BadRequestException('Không khóa tài khoản quản trị viên.');
      }

      const { tk, bacSi } = await this._khoaTheoThuTu(em, tkBanDau);

      // Chỉ kiểm tra lịch sắp tới khi khóa (ACTIVE -> LOCKED) bác sĩ
      if (tk.trangThai === TrangThaiTaiKhoan.ACTIVE && bacSi) {
        const homNay = this.thoiGian.homNay();
        const soLichChuaKham = await em.count(LichHen, {
          where: {
            bacSiId: bacSi.id,
            trangThai: In([TrangThaiLichHen.DA_DAT, TrangThaiLichHen.DA_DEN]),
            ngayKham: MoreThanOrEqual(homNay),
          },
        });
        if (soLichChuaKham > 0) {
          throw new ConflictException(
            `Bác sĩ này còn ${soLichChuaKham} lịch hẹn chưa khám. Hãy cho khám xong hoặc đổi/hủy các lịch đó trước khi khóa.`,
          );
        }
      }

      tk.trangThai =
        tk.trangThai === TrangThaiTaiKhoan.ACTIVE
          ? TrangThaiTaiKhoan.LOCKED
          : TrangThaiTaiKhoan.ACTIVE;
      await em.save(TaiKhoan, tk);

      return {
        id: tk.id,
        locked: tk.trangThai === TrangThaiTaiKhoan.LOCKED,
      };
    });
  }

  // ---- Xóa tài khoản chưa có dữ liệu (DELETE /admin/accounts/:id) ----
  async xoaTaiKhoan(id: number, adminTaiKhoanId: number) {
    return this.dataSource.transaction(async (em) => {
      const tkBanDau = await em.findOne(TaiKhoan, {
        where: { id },
        relations: { vaiTro: true, bacSi: true, benhNhan: true },
      });
      if (!tkBanDau) throw new NotFoundException('Không tìm thấy tài khoản.');
      if (tkBanDau.id === adminTaiKhoanId) {
        throw new BadRequestException('Bạn không thể tự xóa tài khoản của mình.');
      }

      const { tk, bacSi, benhNhan } = await this._khoaTheoThuTu(em, tkBanDau);
      const maVaiTro = tkBanDau.vaiTro?.maVaiTro ?? '';

      // Tính lại quyền xóa bên trong transaction sau khi đã khóa dòng
      const dem: ThongKeSuDungTaiKhoan = { lanDangNhapCuoi: tk.lanDangNhapCuoi };
      if (maVaiTro === 'BENH_NHAN' && benhNhan) {
        dem.soLichBenhNhan = await em.count(LichHen, { where: { benhNhanId: benhNhan.id } });
      } else if (maVaiTro === 'BAC_SI' && bacSi) {
        dem.soLichBacSi = await em.count(LichHen, { where: { bacSiId: bacSi.id } });
      } else if (maVaiTro === 'DUOC_SI') {
        dem.soDonDuocSi = await em.count(DonThuoc, { where: { duocSiId: tk.id } });
      } else if (maVaiTro === 'THU_NGAN') {
        dem.soHoaDonThuNgan = await em.count(HoaDon, { where: { thuNganId: tk.id } });
      }

      const quyenXoa = tinhQuyenXoa(maVaiTro, dem);
      if (!quyenXoa.canDelete) {
        throw new ConflictException(quyenXoa.deleteReason);
      }

      if (maVaiTro === 'BAC_SI' && bacSi) {
        await em.delete(LichLamViec, { bacSiId: bacSi.id });
        await em.delete(BacSi, { id: bacSi.id });
      }
      if (maVaiTro === 'BENH_NHAN' && benhNhan) {
        await em.delete(BenhNhan, { id: benhNhan.id });
      }

      await em.delete(ThongBao, { taiKhoanId: tk.id });
      await em.delete(OtpCode, { email: tk.email.trim().toLowerCase() });
      await em.delete(TaiKhoan, { id: tk.id });

      return { id: tk.id, deleted: true };
    });
  }

  // ---- Sửa thông tin bác sĩ (PATCH /admin/doctors/:id) ----
  async suaBacSi(bacSiId: number, dto: CapNhatBacSiDto) {
    let hoTenMoi: string | undefined;
    if (dto.fullName !== undefined) {
      hoTenMoi = boTienToBacSi(dto.fullName);
      if (hoTenMoi.length < 2) {
        throw new BadRequestException('Vui lòng nhập họ tên bác sĩ.');
      }
      if (hoTenMoi.length > 100) {
        throw new BadRequestException('Họ tên bác sĩ tối đa 100 ký tự.');
      }
    }

    let chuyenKhoaMoi: ChuyenKhoa | undefined;
    if (dto.specialty !== undefined) {
      const tenCk = dto.specialty.trim();
      const found = tenCk
        ? await this.repoChuyenKhoa.findOne({ where: { tenChuyenKhoa: tenCk, hoatDong: true } })
        : null;
      if (!found) {
        throw new BadRequestException('Chuyên khoa không hợp lệ.');
      }
      chuyenKhoaMoi = found;
    }

    if (
      dto.price !== undefined &&
      (!Number.isInteger(dto.price) || dto.price < 0 || dto.price > 100_000_000)
    ) {
      throw new BadRequestException('Tiền khám phải là số nguyên từ 0 đến 100.000.000.');
    }

    const hoSoBoSung = this._kiemTraHoSoChuyenMonTungPhan(dto);

    const bacSiDaLuu = await this.dataSource.transaction(async (em) => {
      const khoaBs = await em.findOne(BacSi, {
        where: { id: bacSiId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!khoaBs) throw new NotFoundException('Không tìm thấy bác sĩ.');

      const bacSi = await em.findOne(BacSi, {
        where: { id: bacSiId },
        relations: { taiKhoan: true, chuyenKhoa: true },
      });
      if (!bacSi) throw new NotFoundException('Không tìm thấy bác sĩ.');

      if (hoTenMoi !== undefined && bacSi.taiKhoan) {
        await em.update(TaiKhoan, { id: bacSi.taiKhoan.id }, { hoTen: hoTenMoi });
        bacSi.taiKhoan.hoTen = hoTenMoi;
      }

      if (chuyenKhoaMoi) bacSi.chuyenKhoa = chuyenKhoaMoi;
      if (dto.price !== undefined) bacSi.giaKham = dto.price;
      if (hoSoBoSung.hocVi !== undefined) bacSi.hocVi = hoSoBoSung.hocVi;
      if (hoSoBoSung.chucVu !== undefined) bacSi.chucVu = hoSoBoSung.chucVu;
      if (hoSoBoSung.theManh !== undefined) bacSi.theManh = hoSoBoSung.theManh;
      if (hoSoBoSung.soNamKinhNghiem !== undefined) {
        bacSi.soNamKinhNghiem = hoSoBoSung.soNamKinhNghiem;
      }
      if (hoSoBoSung.gioiThieu !== undefined) bacSi.gioiThieu = hoSoBoSung.gioiThieu;

      await em.save(BacSi, bacSi);
      return bacSi;
    });

    return {
      id: bacSiDaLuu.id,
      fullName: bacSiDaLuu.taiKhoan?.hoTen ?? '',
      specialtyId: bacSiDaLuu.chuyenKhoa?.id ?? null,
      specialty: bacSiDaLuu.chuyenKhoa?.tenChuyenKhoa ?? '',
      price: Number(bacSiDaLuu.giaKham),
      title: bacSiDaLuu.hocVi,
      position: bacSiDaLuu.chucVu,
      strengths: bacSiDaLuu.theManh,
      experienceYears: bacSiDaLuu.soNamKinhNghiem,
      intro: bacSiDaLuu.gioiThieu,
    };
  }

  // ---- Helper khóa dòng theo quy tắc chung 1: bác sĩ khóa bac_si trước rồi mới khóa tai_khoan ----
  private async _khoaTheoThuTu(em: EntityManager, tkBanDau: TaiKhoan) {
    let bacSi: BacSi | null = null;
    if (tkBanDau.vaiTro?.maVaiTro === 'BAC_SI' && tkBanDau.bacSi) {
      bacSi = await em.findOne(BacSi, {
        where: { id: tkBanDau.bacSi.id },
        lock: { mode: 'pessimistic_write' },
      });
    }

    const tk = await em.findOne(TaiKhoan, {
      where: { id: tkBanDau.id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!tk) throw new NotFoundException('Không tìm thấy tài khoản.');

    return { tk, bacSi, benhNhan: tkBanDau.benhNhan ?? null };
  }

  private async _demTheoNhom<T extends object>(
    repo: Repository<T>,
    alias: string,
    cot: string,
    ids: number[],
  ): Promise<Map<number, number>> {
    const ketQua = new Map<number, number>();
    if (ids.length === 0) return ketQua;

    const rows = await repo
      .createQueryBuilder(alias)
      .select(cot, 'id')
      .addSelect('COUNT(*)', 'cnt')
      .where(`${cot} IN (:...ids)`, { ids })
      .groupBy(cot)
      .getRawMany<{ id: string | number; cnt: string | number }>();

    for (const r of rows) {
      ketQua.set(Number(r.id), Number(r.cnt));
    }
    return ketQua;
  }

  private _kiemTraHoSoChuyenMon(dto: TaoTaiKhoanNhanVienDto) {
    const kq = this._kiemTraHoSoChuyenMonTungPhan(dto);
    return {
      hocVi: kq.hocVi ?? null,
      chucVu: kq.chucVu ?? null,
      theManh: kq.theManh ?? null,
      soNamKinhNghiem: kq.soNamKinhNghiem ?? null,
      gioiThieu: kq.gioiThieu ?? null,
    };
  }

  private _kiemTraHoSoChuyenMonTungPhan(dto: Partial<CapNhatBacSiDto>) {
    const kiemTraChuoi = (val: string | null | undefined, toiDa: number, tenTruong: string) => {
      if (val === undefined) return undefined;
      if (val === null) return null;
      const sach = val.trim();
      if (!sach) return null;
      if (sach.length > toiDa) {
        throw new BadRequestException(`${tenTruong} tối đa ${toiDa} ký tự.`);
      }
      return sach;
    };

    let soNamKinhNghiem: number | null | undefined;
    if (dto.experienceYears !== undefined) {
      if (dto.experienceYears === null) {
        soNamKinhNghiem = null;
      } else if (
        !Number.isInteger(dto.experienceYears) ||
        dto.experienceYears < 0 ||
        dto.experienceYears > 80
      ) {
        throw new BadRequestException('Số năm kinh nghiệm phải là số nguyên từ 0 đến 80.');
      } else {
        soNamKinhNghiem = dto.experienceYears;
      }
    }

    return {
      hocVi: kiemTraChuoi(dto.title, 50, 'Học vị'),
      chucVu: kiemTraChuoi(dto.position, 100, 'Chức vụ'),
      theManh: kiemTraChuoi(dto.strengths, 255, 'Thế mạnh'),
      soNamKinhNghiem,
      gioiThieu: kiemTraChuoi(dto.intro, 500, 'Giới thiệu'),
    };
  }

  private _dinhDangTaiKhoan(
    tk: TaiKhoan,
    quyenXoa: { canDelete: boolean; deleteReason: string },
  ) {
    const maVaiTro = tk.vaiTro?.maVaiTro ?? '';
    return {
      id: tk.id,
      fullName: tk.hoTen,
      username: tk.tenDangNhap,
      email: tk.email,
      role: maVaiTro,
      locked: tk.trangThai === TrangThaiTaiKhoan.LOCKED,
      lastLoginAt: tk.lanDangNhapCuoi ?? null,
      canDelete: quyenXoa.canDelete,
      deleteReason: quyenXoa.deleteReason,
      doctor: tk.bacSi
        ? {
          id: tk.bacSi.id,
          specialtyId: tk.bacSi.chuyenKhoa?.id ?? null,
          specialty: tk.bacSi.chuyenKhoa?.tenChuyenKhoa ?? '',
          price: Number(tk.bacSi.giaKham),
          title: tk.bacSi.hocVi,
          position: tk.bacSi.chucVu,
          strengths: tk.bacSi.theManh,
          experienceYears: tk.bacSi.soNamKinhNghiem,
          intro: tk.bacSi.gioiThieu,
        }
        : null,
    };
  }
}
