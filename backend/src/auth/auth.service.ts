import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { randomInt } from 'node:crypto';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, MoreThan, Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { TaiKhoan, TrangThaiTaiKhoan } from '../tai-khoan/tai-khoan.entity.js';
import { OtpCode, LoaiOtp } from '../otp-code/otp-code.entity.js';
import { BenhNhan } from '../benh-nhan/benh-nhan.entity.js';
import { VaiTro } from '../vai-tro/vai-tro.entity.js';

const OTP_LENGTH = 6;
const OTP_VALID_MS = 10 * 60 * 1000;
const OTP_RESEND_MS = 45 * 1000;
const OTP_MAX_WRONG = 5;
const BCRYPT_ROUNDS = 10;

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(TaiKhoan) private readonly repoTaiKhoan: Repository<TaiKhoan>,
    @InjectRepository(OtpCode) private readonly repoOtp: Repository<OtpCode>,
    @InjectRepository(BenhNhan) private readonly repoBenhNhan: Repository<BenhNhan>,
    @InjectRepository(VaiTro) private readonly repoVaiTro: Repository<VaiTro>,
    private readonly jwtService: JwtService,
    private readonly dataSource: DataSource,
  ) { }

  private thongTinNguoiDung(tk: TaiKhoan) {
    return {
      id: tk.id,
      tenDangNhap: tk.tenDangNhap,
      email: tk.email,
      hoTen: tk.hoTen,
      vaiTro: tk.vaiTro?.maVaiTro ?? null,
    };
  }

  async dangNhap(identifier: string, password: string) {
    const q = identifier.trim().toLowerCase();
    if (!q || !password) {
      throw new UnauthorizedException('Vui lòng nhập tên đăng nhập (hoặc Gmail) và mật khẩu.');
    }

    const taiKhoan = await this.repoTaiKhoan
      .createQueryBuilder('tk')
      .addSelect('tk.matKhauHash')
      .leftJoinAndSelect('tk.vaiTro', 'vaiTro')
      .where('LOWER(tk.tenDangNhap) = :q OR LOWER(tk.email) = :q', { q })
      .getOne();

    const errChung = 'Sai tên đăng nhập hoặc mật khẩu.';
    if (!taiKhoan) throw new UnauthorizedException(errChung);

    const hopLe = await bcrypt.compare(password, taiKhoan.matKhauHash);
    if (!hopLe) throw new UnauthorizedException(errChung);

    if (taiKhoan.trangThai === TrangThaiTaiKhoan.LOCKED) {
      throw new UnauthorizedException('Tài khoản này đã bị khóa. Liên hệ quản trị viên.');
    }

    await this.repoTaiKhoan.update(taiKhoan.id, { lanDangNhapCuoi: new Date() });

    const payload = { sub: taiKhoan.id, role: taiKhoan.vaiTro?.maVaiTro };
    const token = this.jwtService.sign(payload);
    return { token, user: this.thongTinNguoiDung(taiKhoan) };
  }


  async layThongTin(id: number) {
    const taiKhoan = await this.repoTaiKhoan.findOne({
      where: { id },
      relations: { vaiTro: true },
    });
    if (!taiKhoan || taiKhoan.trangThai === TrangThaiTaiKhoan.LOCKED) {
      throw new UnauthorizedException('Tài khoản không hợp lệ hoặc đã bị khóa.');
    }
    return this.thongTinNguoiDung(taiKhoan);
  }


  async guiOtp(email: string, purpose: 'DANG_KY' | 'QUEN_MAT_KHAU') {
    const emailChuan = email.trim().toLowerCase();
    const thongBaoThanhCong = { message: 'Đã gửi mã OTP. Vui lòng kiểm tra hộp thư.' };

    const daCoTaiKhoan = await this.repoTaiKhoan.existsBy({ email: emailChuan });
    if (purpose === 'DANG_KY' && daCoTaiKhoan) {
      throw new ConflictException('Gmail này đã được dùng để đăng ký tài khoản.');
    }
    // Với QUEN_MAT_KHAU: không lộ email nào đã đăng ký – chỉ lưu OTP khi có tài khoản, nhưng vẫn trả cùng 1 câu
    if (purpose === 'QUEN_MAT_KHAU' && !daCoTaiKhoan) {
      return thongBaoThanhCong;
    }

    // Kiểm tra giới hạn gửi lại
    const loai = purpose === 'DANG_KY' ? LoaiOtp.DANG_KY : LoaiOtp.QUEN_MAT_KHAU;
    const gioCach = new Date(Date.now() - OTP_RESEND_MS);
    const otpGanNhat = await this.repoOtp.findOne({
      where: { email: emailChuan, loai, daDung: false },
      order: { createdAt: 'DESC' },
    });
    if (otpGanNhat && otpGanNhat.createdAt > gioCach) {
      const conLai = Math.ceil((OTP_RESEND_MS - (Date.now() - otpGanNhat.createdAt.getTime())) / 1000);
      throw new HttpException(`Vui lòng đợi ${conLai} giây rồi gửi lại mã.`, HttpStatus.TOO_MANY_REQUESTS);
    }

    // Tạo mã OTP 6 số
    const ma = String(randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, '0');
    const maHash = await bcrypt.hash(ma, BCRYPT_ROUNDS);
    const hetHan = new Date(Date.now() + OTP_VALID_MS);

    // Hủy OTP cũ cùng email+loại chưa dùng để tránh rác
    await this.repoOtp.update({ email: emailChuan, loai, daDung: false }, { daDung: true });

    const otp = this.repoOtp.create({ email: emailChuan, loai, maHash, hetHan, soLanSai: 0, daDung: false });
    await this.repoOtp.save(otp);

    // Giai đoạn đầu: in ra console thay vì gửi email thật
    console.log(`[OTP] ${emailChuan} (${purpose}): ${ma}`);
    return thongBaoThanhCong;
  }


  async xacNhanOtp(email: string, code: string) {
    const emailChuan = email.trim().toLowerCase();
    const otp = await this._timOtp(emailChuan, LoaiOtp.DANG_KY);

    await this._kiemTraMa(otp, code);
    return { ok: true };
  }


  async dangKy(input: {
    hoTen: string;
    soDienThoai: string;
    email: string;
    tenDangNhap: string;
    matKhau: string;
    xacNhanMatKhau: string;
    code: string;
  }) {
    const emailChuan = input.email.trim().toLowerCase();
    const tenDangNhapChuan = input.tenDangNhap.trim().toLowerCase();
    const sdtChuan = input.soDienThoai.replace(/\D/g, '');

    if (input.hoTen.trim().length < 2) throw new BadRequestException('Vui lòng nhập họ và tên bệnh nhân.');
    if (!/^0\d{9}$/.test(sdtChuan))
      throw new BadRequestException('Số điện thoại phải có 10 chữ số và bắt đầu bằng số 0.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailChuan))
      throw new BadRequestException('Địa chỉ Gmail chưa đúng định dạng.');
    if (!/^[a-z0-9._]{4,30}$/.test(tenDangNhapChuan))
      throw new BadRequestException('Tên đăng nhập gồm 4-30 ký tự: chữ thường không dấu, số, dấu chấm hoặc gạch dưới.');
    if (input.matKhau.length < 6 || input.matKhau.length > 50)
      throw new BadRequestException('Mật khẩu phải có ít nhất 6 ký tự.');
    if (input.matKhau !== input.xacNhanMatKhau)
      throw new BadRequestException('Mật khẩu xác nhận không khớp.');

    // Kiểm tra trùng
    if (await this.repoTaiKhoan.existsBy({ tenDangNhap: tenDangNhapChuan }))
      throw new ConflictException('Tên đăng nhập này đã tồn tại.');
    if (await this.repoTaiKhoan.existsBy({ email: emailChuan }))
      throw new ConflictException('Gmail này đã được dùng để đăng ký tài khoản.');

    const otp = await this._timOtp(emailChuan, LoaiOtp.DANG_KY);
    await this._kiemTraMa(otp, input.code);

    const vaiTro = await this.repoVaiTro.findOneByOrFail({ maVaiTro: 'BENH_NHAN' });

    const matKhauHash = await bcrypt.hash(input.matKhau, BCRYPT_ROUNDS);
    const hoTenSach = input.hoTen.trim().replace(/\s+/g, ' ');

    const taiKhoan = await this.dataSource.transaction(async (em) => {
      const bnCoSan = await em.findOne(BenhNhan, {
        where: { hoTen: hoTenSach, soDienThoai: sdtChuan },
      });
      if (bnCoSan && bnCoSan.taiKhoanId !== null) {
        throw new ConflictException('Hồ sơ bệnh nhân này đã gắn với tài khoản khác.');
      }

      const tk = em.create(TaiKhoan, {
        vaiTroId: vaiTro.id,
        tenDangNhap: tenDangNhapChuan,
        matKhauHash,
        email: emailChuan,
        hoTen: hoTenSach,
        trangThai: TrangThaiTaiKhoan.ACTIVE,
        lanDangNhapCuoi: new Date(),
      });
      const tkDaLuu = await em.save(TaiKhoan, tk);

      if (bnCoSan) {
        await em.update(BenhNhan, bnCoSan.id, { taiKhoanId: tkDaLuu.id });
      } else {
        const bn = em.create(BenhNhan, {
          taiKhoanId: tkDaLuu.id,
          hoTen: hoTenSach,
          soDienThoai: sdtChuan,
          namSinh: null,
          gioiTinh: null,
          cccd: null,
        });
        await em.save(BenhNhan, bn);
      }

      return tkDaLuu;
    });

    await this.repoOtp.update(otp.id, { daDung: true });

    taiKhoan.vaiTro = vaiTro;
    const payload = { sub: taiKhoan.id, role: vaiTro.maVaiTro };
    const token = this.jwtService.sign(payload);
    return { token, user: this.thongTinNguoiDung(taiKhoan) };
  }


  async datLaiMatKhau(email: string, code: string, matKhauMoi: string, xacNhan: string) {
    if (matKhauMoi.length < 6 || matKhauMoi.length > 50)
      throw new BadRequestException('Mật khẩu mới phải có ít nhất 6 ký tự.');
    if (matKhauMoi !== xacNhan)
      throw new BadRequestException('Mật khẩu mới và xác nhận mật khẩu chưa khớp.');

    const emailChuan = email.trim().toLowerCase();
    const otp = await this._timOtp(emailChuan, LoaiOtp.QUEN_MAT_KHAU);
    await this._kiemTraMa(otp, code);

    const taiKhoan = await this.repoTaiKhoan.findOneBy({ email: emailChuan });
    if (!taiKhoan) throw new BadRequestException('Không tìm thấy tài khoản gắn với địa chỉ Gmail này.');

    const matKhauHash = await bcrypt.hash(matKhauMoi, BCRYPT_ROUNDS);
    await this.repoTaiKhoan.update(taiKhoan.id, { matKhauHash });
    await this.repoOtp.update(otp.id, { daDung: true });

    return { message: 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại.' };
  }


  private async _timOtp(email: string, loai: LoaiOtp): Promise<OtpCode> {
    const gioCon = new Date();
    const otp = await this.repoOtp.findOne({
      where: { email, loai, daDung: false, hetHan: MoreThan(gioCon) },
      order: { createdAt: 'DESC' },
      select: { id: true, email: true, loai: true, maHash: true, hetHan: true, soLanSai: true, daDung: true, createdAt: true },
    });
    if (!otp) throw new BadRequestException('Bạn chưa yêu cầu gửi mã OTP. Hãy bấm gửi mã trước.');
    if (otp.soLanSai >= OTP_MAX_WRONG) throw new BadRequestException('Bạn đã nhập sai quá nhiều lần. Hãy gửi lại mã mới.');
    return otp;
  }

  private async _kiemTraMa(otp: OtpCode, code: string): Promise<void> {
    if (code.trim().length !== OTP_LENGTH)
      throw new BadRequestException(`Vui lòng nhập đủ ${OTP_LENGTH} chữ số OTP.`);

    const hopLe = await bcrypt.compare(code.trim(), otp.maHash);
    if (!hopLe) {
      const lanSaiMoi = otp.soLanSai + 1;
      await this.repoOtp.update(otp.id, { soLanSai: lanSaiMoi });
      const con = OTP_MAX_WRONG - lanSaiMoi;
      if (con > 0) throw new BadRequestException(`Mã OTP chưa đúng. Bạn còn ${con} lần thử.`);
      throw new BadRequestException('Bạn đã nhập sai quá nhiều lần. Hãy gửi lại mã mới.');
    }
  }
}
