import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, DataSource, In, Not, Repository } from 'typeorm';
import { LichLamViec, TrangThaiCa } from './lich-lam-viec.entity.js';
import { BacSi } from '../bac-si/bac-si.entity.js';
import { LichHen, TrangThaiLichHen } from '../lich-hen/lich-hen.entity.js';
import { ThongBao } from '../thong-bao/thong-bao.entity.js';
import { TrangThaiTaiKhoan } from '../tai-khoan/tai-khoan.entity.js';
import {
  chuanHoaGio,
  gioSangPhut,
  sinhKhungGio,
  SUC_CHUA_KHUNG,
} from '../dung-chung/quy-tac-lich.js';
import { ThoiGianService } from '../dung-chung/thoi-gian.service.js';
import { BaoNghiCaDto, SaoChepTuanDto, TaoCaLamViecDto } from './lich-lam-viec.dto.js';

function laNgayHopLe(ngay: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ngay)) return false;
  const [nam, thang, ng] = ngay.split('-').map(Number);
  const dt = new Date(nam, thang - 1, ng);
  return dt.getFullYear() === nam && dt.getMonth() === thang - 1 && dt.getDate() === ng;
}

function laThuHai(ngay: string): boolean {
  const [nam, thang, ng] = ngay.split('-').map(Number);
  return new Date(nam, thang - 1, ng).getDay() === 1;
}

function laGioHopLe(gio: string): boolean {
  if (!/^\d{2}:\d{2}$/.test(gio)) return false;
  const [h, p] = gio.split(':').map(Number);
  return h >= 0 && h <= 23 && p >= 0 && p <= 59;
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

function dinhDangNgayHienThi(ngay: string): string {
  const [nam, thang, ng] = ngay.split('-');
  return `${ng}/${thang}/${nam}`;
}

/** Kiểm tra 2 khoảng giờ [bd1, kt1) và [bd2, kt2) có chồng lên nhau không. */
function coChongGio(bd1: number, kt1: number, bd2: number, kt2: number): boolean {
  return bd1 < kt2 && bd2 < kt1;
}

@Injectable()
export class LichLamViecService {
  constructor(
    @InjectRepository(LichLamViec) private readonly repoCa: Repository<LichLamViec>,
    @InjectRepository(BacSi) private readonly repoBacSi: Repository<BacSi>,
    @InjectRepository(LichHen) private readonly repoLichHen: Repository<LichHen>,
    private readonly thoiGian: ThoiGianService,
    private readonly dataSource: DataSource,
  ) { }

  // ---- Lấy danh sách ca trong khoảng ngày (kèm số lịch DA_DAT / DA_DEN) ----
  async layDanhSach(from?: string, to?: string, doctorId?: number) {
    if (from !== undefined && !laNgayHopLe(from)) {
      throw new BadRequestException('Ngày bắt đầu không hợp lệ (YYYY-MM-DD).');
    }
    if (to !== undefined && !laNgayHopLe(to)) {
      throw new BadRequestException('Ngày kết thúc không hợp lệ (YYYY-MM-DD).');
    }
    if (from && to && from > to) {
      throw new BadRequestException('Ngày bắt đầu không được sau ngày kết thúc.');
    }

    // Nếu không truyền cả from và to thì mặc định chỉ lấy trong 30 ngày tới
    let tuNgay = from;
    let denNgay = to;
    if (tuNgay === undefined && denNgay === undefined) {
      tuNgay = this.thoiGian.homNay();
      denNgay = congNgayChuoi(tuNgay, 30);
    }

    const qb = this.repoCa
      .createQueryBuilder('ca')
      .leftJoinAndSelect('ca.bacSi', 'bs')
      .leftJoinAndSelect('bs.taiKhoan', 'tk')
      .leftJoinAndSelect('bs.chuyenKhoa', 'ck')
      .orderBy('ca.ngay', 'ASC')
      .addOrderBy('ca.gioBatDau', 'ASC')
      .addOrderBy('ca.id', 'ASC');

    if (tuNgay) qb.andWhere('ca.ngay >= :from', { from: tuNgay });
    if (denNgay) qb.andWhere('ca.ngay <= :to', { to: denNgay });
    if (doctorId !== undefined) qb.andWhere('ca.bacSiId = :doctorId', { doctorId });

    const danhSachCa = await qb.getMany();
    if (danhSachCa.length === 0) return [];

    // Lấy các lịch đang đặt (DA_DAT / DA_DEN) của đúng các bác sĩ và các ngày trong kết quả
    const dsBacSiId = [...new Set(danhSachCa.map((c) => c.bacSiId))];
    const dsNgay = [...new Set(danhSachCa.map((c) => c.ngay))];
    const dsLich = await this.repoLichHen.find({
      where: {
        bacSiId: In(dsBacSiId),
        ngayKham: In(dsNgay),
        trangThai: In([TrangThaiLichHen.DA_DAT, TrangThaiLichHen.DA_DEN]),
      },
    });

    return danhSachCa.map((ca) => {
      const batDau = gioSangPhut(ca.gioBatDau);
      const ketThuc = gioSangPhut(ca.gioKetThuc);
      const bookedCount = dsLich.filter((lh) => {
        if (lh.bacSiId !== ca.bacSiId || lh.ngayKham !== ca.ngay) return false;
        const gio = gioSangPhut(lh.gioKham);
        return gio >= batDau && gio < ketThuc;
      }).length;

      return this._dinhDangCa(ca, bookedCount);
    });
  }

  // ---- Thêm 1 ca làm việc ----
  async taoCa(dto: TaoCaLamViecDto) {
    // 1. Bác sĩ tồn tại và không bị khóa (nạp cả chuyên khoa để trả đủ thông tin ca mới)
    const bacSi = await this.repoBacSi.findOne({
      where: { id: dto.doctorId },
      relations: { taiKhoan: true, chuyenKhoa: true },
    });
    if (!bacSi) throw new NotFoundException('Không tìm thấy bác sĩ này.');
    if (bacSi.taiKhoan?.trangThai === TrangThaiTaiKhoan.LOCKED) {
      throw new BadRequestException('Bác sĩ đang bị khóa, không thể xếp ca làm việc.');
    }

    // 2. Ngày hợp lệ và không ở quá khứ
    if (!laNgayHopLe(dto.date)) {
      throw new BadRequestException('Ngày làm việc không hợp lệ (YYYY-MM-DD).');
    }
    const homNay = this.thoiGian.homNay();
    if (dto.date < homNay) {
      throw new BadRequestException('Không thể xếp ca làm việc cho thời gian đã qua.');
    }

    // 3. Giờ kết thúc > giờ bắt đầu, không nằm ở thời gian đã qua, slotMinutes 15..60 và độ dài ca chia hết
    if (!laGioHopLe(dto.startTime) || !laGioHopLe(dto.endTime)) {
      throw new BadRequestException('Giờ bắt đầu hoặc giờ kết thúc không hợp lệ (HH:MM).');
    }
    const batDauPhut = gioSangPhut(dto.startTime);
    const ketThucPhut = gioSangPhut(dto.endTime);
    if (ketThucPhut <= batDauPhut) {
      throw new BadRequestException('Giờ kết thúc phải sau giờ bắt đầu.');
    }
    if (dto.date === homNay && ketThucPhut <= gioSangPhut(this.thoiGian.gioHienTai())) {
      throw new BadRequestException('Không thể xếp ca làm việc cho thời gian đã qua.');
    }
    if (!Number.isInteger(dto.slotMinutes) || dto.slotMinutes < 15 || dto.slotMinutes > 60) {
      throw new BadRequestException('Thời lượng mỗi khung phải từ 15 đến 60 phút.');
    }
    if ((ketThucPhut - batDauPhut) % dto.slotMinutes !== 0) {
      throw new BadRequestException('Độ dài ca làm việc phải chia hết cho thời lượng mỗi khung.');
    }

    // 4. Trong transaction: khóa dòng bác sĩ, kiểm tra không chồng giờ, rồi lưu
    const caMoi = await this.dataSource.transaction(async (em) => {
      await em.findOne(BacSi, {
        where: { id: dto.doctorId },
        lock: { mode: 'pessimistic_write' },
      });

      const caTrongNgay = await em.find(LichLamViec, {
        where: { bacSiId: dto.doctorId, ngay: dto.date },
      });
      const biChong = caTrongNgay.some((ca) =>
        coChongGio(batDauPhut, ketThucPhut, gioSangPhut(ca.gioBatDau), gioSangPhut(ca.gioKetThuc)),
      );
      if (biChong) {
        throw new ConflictException('Ca làm việc bị chồng giờ với ca khác của bác sĩ trong ngày.');
      }

      const ca = em.create(LichLamViec, {
        bacSiId: dto.doctorId,
        ngay: dto.date,
        gioBatDau: dto.startTime,
        gioKetThuc: dto.endTime,
        thoiLuongPhut: dto.slotMinutes,
        trangThai: TrangThaiCa.LAM,
        lyDoNghi: null,
      });

      try {
        return await em.save(LichLamViec, ca);
      } catch (err: unknown) {
        const loiDb = err as { code?: string; errno?: number; driverError?: { code?: string; errno?: number } };
        const code = loiDb?.code ?? loiDb?.driverError?.code;
        const errno = loiDb?.errno ?? loiDb?.driverError?.errno;
        if (code === 'ER_DUP_ENTRY' || errno === 1062) {
          throw new ConflictException('Ca làm việc bị chồng giờ với ca khác của bác sĩ trong ngày.');
        }
        throw err;
      }
    });

    caMoi.bacSi = bacSi;
    return this._dinhDangCa(caMoi, 0);
  }

  // ---- Sao chép toàn bộ ca (kể cả ca đã nghỉ đột xuất) từ tuần nguồn sang tuần đích, ca mới luôn ở trạng thái LAM ----
  async saoChepTuan(dto: SaoChepTuanDto) {
    if (!laNgayHopLe(dto.fromMonday) || !laNgayHopLe(dto.toMonday)) {
      throw new BadRequestException('Ngày đầu tuần không hợp lệ (YYYY-MM-DD).');
    }
    if (!laThuHai(dto.fromMonday) || !laThuHai(dto.toMonday)) {
      throw new BadRequestException('Ngày đầu tuần phải là thứ Hai.');
    }

    const fromEnd = congNgayChuoi(dto.fromMonday, 6);
    const toEnd = congNgayChuoi(dto.toMonday, 6);
    const homNay = this.thoiGian.homNay();

    const [caNguon, caDichHienCo] = await Promise.all([
      this.repoCa.find({
        where: {
          ngay: Between(dto.fromMonday, fromEnd),
        },
        relations: { bacSi: { taiKhoan: true } },
        order: { ngay: 'ASC', gioBatDau: 'ASC', id: 'ASC' },
      }),
      this.repoCa.find({
        where: {
          ngay: Between(dto.toMonday, toEnd),
        },
      }),
    ]);

    // Gom các ca đã có ở tuần đích để kiểm tra trùng / chồng giờ nhanh
    const caDichTheoKey = new Map<string, Array<{ bd: number; kt: number }>>();
    for (const ca of caDichHienCo) {
      const key = `${ca.bacSiId}_${ca.ngay}`;
      const danhSach = caDichTheoKey.get(key) ?? [];
      danhSach.push({ bd: gioSangPhut(ca.gioBatDau), kt: gioSangPhut(ca.gioKetThuc) });
      caDichTheoKey.set(key, danhSach);
    }

    const danhSachCanTao: LichLamViec[] = [];
    for (const ca of caNguon) {
      // Bỏ qua ca của bác sĩ đang bị khóa
      if (ca.bacSi?.taiKhoan?.trangThai === TrangThaiTaiKhoan.LOCKED) continue;

      const lechNgay = tinhKhoangCachNgay(dto.fromMonday, ca.ngay);
      const ngayDich = congNgayChuoi(dto.toMonday, lechNgay);

      // Không sao chép vào ngày quá khứ
      if (ngayDich < homNay) continue;

      const bd = gioSangPhut(ca.gioBatDau);
      const kt = gioSangPhut(ca.gioKetThuc);
      const key = `${ca.bacSiId}_${ngayDich}`;
      const daCo = caDichTheoKey.get(key) ?? [];

      if (daCo.some((item) => coChongGio(bd, kt, item.bd, item.kt))) continue;

      daCo.push({ bd, kt });
      caDichTheoKey.set(key, daCo);

      danhSachCanTao.push(
        this.repoCa.create({
          bacSiId: ca.bacSiId,
          ngay: ngayDich,
          gioBatDau: chuanHoaGio(ca.gioBatDau),
          gioKetThuc: chuanHoaGio(ca.gioKetThuc),
          thoiLuongPhut: ca.thoiLuongPhut,
          trangThai: TrangThaiCa.LAM,
          lyDoNghi: null,
        }),
      );
    }

    if (danhSachCanTao.length > 0) {
      await this.dataSource.transaction((em) => em.save(LichLamViec, danhSachCanTao));
    }

    return { createdCount: danhSachCanTao.length };
  }

  async xoaCa(id: number) {
    const homNay = this.thoiGian.homNay();
    const gioHienTaiPhut = gioSangPhut(this.thoiGian.gioHienTai());

    await this.dataSource.transaction(async (em) => {
      const caBanDau = await em.findOne(LichLamViec, { where: { id } });
      if (!caBanDau) throw new NotFoundException('Không tìm thấy ca làm việc.');

      // Khóa dòng bác sĩ trước (cùng thứ tự khóa với taoCa, baoNghiCa, datLich)
      await em.findOne(BacSi, {
        where: { id: caBanDau.bacSiId },
        lock: { mode: 'pessimistic_write' },
      });

      const ca = await em.findOne(LichLamViec, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!ca) throw new NotFoundException('Không tìm thấy ca làm việc.');

      if (ca.ngay < homNay || (ca.ngay === homNay && gioHienTaiPhut >= gioSangPhut(ca.gioBatDau))) {
        throw new BadRequestException('Không thể xóa ca làm việc đã bắt đầu hoặc đã qua.');
      }

      const dsLich = await em.find(LichHen, {
        where: {
          bacSiId: ca.bacSiId,
          ngayKham: ca.ngay,
          trangThai: In([
            TrangThaiLichHen.DA_DAT,
            TrangThaiLichHen.DA_DEN,
            TrangThaiLichHen.DANG_KHAM,
            TrangThaiLichHen.DA_KHAM,
          ]),
        },
      });

      const batDau = gioSangPhut(ca.gioBatDau);
      const ketThuc = gioSangPhut(ca.gioKetThuc);
      const coLichTrongCa = dsLich.some((lh) => {
        const gio = gioSangPhut(lh.gioKham);
        return gio >= batDau && gio < ketThuc;
      });
      if (coLichTrongCa) {
        throw new ConflictException(
          'Ca này đã có bệnh nhân đặt. Hãy dùng "Nghỉ đột xuất" để báo bệnh nhân.',
        );
      }

      await em.delete(LichLamViec, { id });
    });

    return { message: 'Xóa ca làm việc thành công.' };
  }

  async baoNghiCa(id: number, dto: BaoNghiCaDto) {
    const lyDo = dto.reason.trim();
    if (!lyDo) throw new BadRequestException('Vui lòng nhập lý do nghỉ.');
    if (lyDo.length > 255) throw new BadRequestException('Lý do nghỉ quá dài (tối đa 255 ký tự).');

    const homNay = this.thoiGian.homNay();
    const gioHienTaiPhut = gioSangPhut(this.thoiGian.gioHienTai());

    return this.dataSource.transaction(async (em) => {
      const caBanDau = await em.findOne(LichLamViec, { where: { id } });
      if (!caBanDau) throw new NotFoundException('Không tìm thấy ca làm việc.');

      // Khóa dòng bác sĩ trước khi đổi ca sang NGHI và hủy lịch
      await em.findOne(BacSi, {
        where: { id: caBanDau.bacSiId },
        lock: { mode: 'pessimistic_write' },
      });

      const ca = await em.findOne(LichLamViec, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!ca) throw new NotFoundException('Không tìm thấy ca làm việc.');
      if (ca.ngay < homNay || (ca.ngay === homNay && gioHienTaiPhut >= gioSangPhut(ca.gioKetThuc))) {
        throw new BadRequestException('Không thể báo nghỉ đột xuất cho ca làm việc đã kết thúc.');
      }
      if (ca.trangThai === TrangThaiCa.NGHI) {
        throw new BadRequestException('Ca này đã được báo nghỉ trước đó.');
      }

      // 1. Đổi ca sang NGHI
      ca.trangThai = TrangThaiCa.NGHI;
      ca.lyDoNghi = lyDo;
      await em.save(LichLamViec, ca);

      // 2. Hủy các lịch DA_DAT / DA_DEN trong ca (>= gio_bat_dau và < gio_ket_thuc)
      // Lịch DANG_KHAM và DA_KHAM giữ nguyên
      const dsLich = await em.find(LichHen, {
        where: {
          bacSiId: ca.bacSiId,
          ngayKham: ca.ngay,
          trangThai: In([TrangThaiLichHen.DA_DAT, TrangThaiLichHen.DA_DEN]),
        },
        relations: { benhNhan: true },
      });

      const batDau = gioSangPhut(ca.gioBatDau);
      const ketThuc = gioSangPhut(ca.gioKetThuc);
      const lichCanHuy = dsLich.filter((lh) => {
        const gio = gioSangPhut(lh.gioKham);
        return gio >= batDau && gio < ketThuc;
      });

      if (lichCanHuy.length > 0) {
        for (const lh of lichCanHuy) {
          lh.trangThai = TrangThaiLichHen.DA_HUY;
          lh.lyDoHuy = `Bác sĩ nghỉ: ${lyDo}`.slice(0, 255);
        }
        await em.save(LichHen, lichCanHuy);
      }

      const lichCoTaiKhoan = lichCanHuy.filter((lh) => lh.benhNhan?.taiKhoanId != null);
      if (lichCoTaiKhoan.length > 0) {
        const bacSiInfo = await em.findOne(BacSi, {
          where: { id: ca.bacSiId },
          relations: { taiKhoan: true, chuyenKhoa: true },
        });
        const chuyenKhoaId = bacSiInfo?.chuyenKhoa?.id;
        const tenBacSi = bacSiInfo?.taiKhoan?.hoTen ?? '';

        // Gợi ý bác sĩ cùng chuyên khoa còn ca LAM trong ngày đó
        const dsCaCungNgay = await em.find(LichLamViec, {
          where: {
            ngay: ca.ngay,
            trangThai: TrangThaiCa.LAM,
            bacSiId: Not(ca.bacSiId),
          },
          relations: { bacSi: { taiKhoan: true, chuyenKhoa: true } },
        });
        const dsTenGoiY = [
          ...new Set(
            dsCaCungNgay
              .filter(
                (c) =>
                  chuyenKhoaId !== undefined &&
                  c.bacSi?.chuyenKhoa?.id === chuyenKhoaId &&
                  c.bacSi?.taiKhoan?.trangThai === TrangThaiTaiKhoan.ACTIVE &&
                  c.bacSi?.taiKhoan?.hoTen,
              )
              .map((c) => c.bacSi.taiKhoan.hoTen),
          ),
        ];

        const ngayDep = dinhDangNgayHienThi(ca.ngay);
        const cauGoiY =
          dsTenGoiY.length > 0
            ? `Bác sĩ cùng chuyên khoa còn lịch hôm đó: ${dsTenGoiY.join(', ')}. Vui lòng đặt lại.`
            : 'Vui lòng chọn ngày khác.';

        const dsThongBao = lichCoTaiKhoan.map((lh) =>
          em.create(ThongBao, {
            taiKhoanId: lh.benhNhan.taiKhoanId!,
            loai: 'BAC_SI_NGHI',
            noiDung:
              `Lịch khám ${chuanHoaGio(lh.gioKham)} ngày ${ngayDep} với BS ${tenBacSi} đã bị hủy vì bác sĩ nghỉ. ${cauGoiY}`.slice(
                0,
                500,
              ),
            daDoc: false,
          }),
        );
        await em.save(ThongBao, dsThongBao);
      }

      // 4. Trả về số lịch hủy và danh sách bệnh nhân vãng lai (không có tài khoản) để lễ tân/admin gọi điện
      const patientsWithoutAccount = lichCanHuy
        .filter((lh) => lh.benhNhan?.taiKhoanId == null)
        .map((lh) => ({
          fullName: lh.benhNhan?.hoTen ?? '',
          phone: lh.benhNhan?.soDienThoai ?? '',
        }));

      return {
        cancelledCount: lichCanHuy.length,
        patientsWithoutAccount,
      };
    });
  }

  // ---- Bác sĩ xem lịch của chính mình (GET /doctor/schedule?date=YYYY-MM-DD) ----
  async layLichBacSi(taiKhoanId: number, date?: string) {
    if (date !== undefined && !laNgayHopLe(date)) {
      throw new BadRequestException('Ngày không hợp lệ (YYYY-MM-DD).');
    }
    const ngayCanXem = date ?? this.thoiGian.homNay();

    const bacSi = await this.repoBacSi.findOne({
      where: { taiKhoan: { id: taiKhoanId } },
    });
    if (!bacSi) throw new NotFoundException('Không tìm thấy hồ sơ bác sĩ.');

    const tatCaCa = await this.repoCa.find({
      where: { bacSiId: bacSi.id, ngay: ngayCanXem },
      order: { gioBatDau: 'ASC', id: 'ASC' },
    });

    const caLam = tatCaCa.filter((c) => c.trangThai === TrangThaiCa.LAM);
    const caNghi = tatCaCa.filter((c) => c.trangThai === TrangThaiCa.NGHI);

    const tapGio = new Set<string>();
    for (const ca of caLam) {
      for (const gio of sinhKhungGio(ca.gioBatDau, ca.gioKetThuc, ca.thoiLuongPhut)) {
        tapGio.add(gio);
      }
    }
    const gioSapXep = [...tapGio].sort((a, b) => gioSangPhut(a) - gioSangPhut(b));

    const dsLich =
      gioSapXep.length > 0
        ? await this.repoLichHen.find({
          where: {
            bacSiId: bacSi.id,
            ngayKham: ngayCanXem,
            trangThai: Not(In([TrangThaiLichHen.DA_HUY, TrangThaiLichHen.KHONG_DEN])),
          },
          relations: { benhNhan: true },
          order: { gioKham: 'ASC', id: 'ASC' },
        })
        : [];

    const slots = gioSapXep.map((time) => {
      const lichTrongKhung = dsLich.filter((lh) => chuanHoaGio(lh.gioKham) === time);
      const count = lichTrongKhung.length;
      return {
        time,
        count,
        capacity: SUC_CHUA_KHUNG,
        full: count >= SUC_CHUA_KHUNG,
        patients: lichTrongKhung.map((lh) => ({
          fullName: lh.benhNhan?.hoTen ?? '',
          reason: lh.lyDoKham,
          status: lh.trangThai,
        })),
      };
    });

    return {
      date: ngayCanXem,
      slots,
      offShifts: caNghi.map((ca) => ({
        id: ca.id,
        startTime: chuanHoaGio(ca.gioBatDau),
        endTime: chuanHoaGio(ca.gioKetThuc),
        reason: ca.lyDoNghi,
      })),
    };
  }

  private _dinhDangCa(ca: LichLamViec, bookedCount: number) {
    return {
      id: ca.id,
      doctorId: ca.bacSiId,
      doctorName: ca.bacSi?.taiKhoan?.hoTen ?? '',
      specialty: ca.bacSi?.chuyenKhoa?.tenChuyenKhoa ?? '',
      date: ca.ngay,
      startTime: chuanHoaGio(ca.gioBatDau),
      endTime: chuanHoaGio(ca.gioKetThuc),
      slotMinutes: ca.thoiLuongPhut,
      status: ca.trangThai,
      offReason: ca.lyDoNghi,
      bookedCount,
    };
  }
}
