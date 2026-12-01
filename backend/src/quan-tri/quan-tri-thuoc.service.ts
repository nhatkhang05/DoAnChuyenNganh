import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Thuoc } from '../thuoc/thuoc.entity.js';
import { LuuThuocDto } from './quan-tri.dto.js';
import { laLoiTrungDb, lamSachTen } from './quan-tri-tien-ich.js';

@Injectable()
export class QuanTriThuocService {
  constructor(
    @InjectRepository(Thuoc) private readonly repoThuoc: Repository<Thuoc>,
  ) { }

  // ---- Danh sách toàn bộ thuốc (cả ngừng bán), sắp theo tên ----
  async layDanhSach() {
    const ds = await this.repoThuoc.find();
    ds.sort((a, b) => a.tenThuoc.localeCompare(b.tenThuoc, 'vi') || a.id - b.id);
    return ds.map((t) => this._dinhDangThuoc(t));
  }

  // ---- Thêm thuốc mới (mặc định đang bán) ----
  async taoThuoc(dto: LuuThuocDto) {
    const { tenThuoc, donVi, gia } = await this._kiemTraHopLe(dto);

    const thuocMoi = this.repoThuoc.create({
      tenThuoc,
      donVi,
      gia,
      conBan: true,
    });
    const daLuu = await this._luuAnToan(thuocMoi);
    return this._dinhDangThuoc(daLuu);
  }

  // ---- Sửa thuốc (chỉ đổi danh mục, không đụng don_gia của đơn cũ) ----
  async suaThuoc(id: number, dto: LuuThuocDto) {
    const thuoc = await this.repoThuoc.findOneBy({ id });
    if (!thuoc) throw new NotFoundException('Không tìm thấy thuốc.');

    const { tenThuoc, donVi, gia } = await this._kiemTraHopLe(dto, id);
    thuoc.tenThuoc = tenThuoc;
    thuoc.donVi = donVi;
    thuoc.gia = gia;

    const daLuu = await this._luuAnToan(thuoc);
    return this._dinhDangThuoc(daLuu);
  }

  // ---- Ngừng bán / bán lại (không xóa thuốc) ----
  async batTatThuoc(id: number) {
    const thuoc = await this.repoThuoc.findOneBy({ id });
    if (!thuoc) throw new NotFoundException('Không tìm thấy thuốc.');

    thuoc.conBan = !thuoc.conBan;
    const daLuu = await this.repoThuoc.save(thuoc);
    return {
      id: daLuu.id,
      active: Boolean(daLuu.conBan),
    };
  }

  private async _kiemTraHopLe(dto: LuuThuocDto, boQuaId?: number) {
    const tenThuoc = lamSachTen(dto.name ?? '');
    if (!tenThuoc) {
      throw new BadRequestException('Vui lòng nhập tên thuốc.');
    }
    if (tenThuoc.length > 150) {
      throw new BadRequestException('Tên thuốc tối đa 150 ký tự.');
    }

    const donVi = lamSachTen(dto.unit ?? '');
    if (!donVi) {
      throw new BadRequestException('Vui lòng nhập đơn vị tính (viên, hộp, chai...).');
    }
    if (donVi.length > 30) {
      throw new BadRequestException('Đơn vị tính tối đa 30 ký tự.');
    }

    if (!Number.isInteger(dto.price) || dto.price < 1 || dto.price > 100_000_000) {
      throw new BadRequestException('Giá thuốc phải là số nguyên lớn hơn 0.');
    }

    const tatCa = await this.repoThuoc.find();
    const tenChuan = tenThuoc.toLocaleLowerCase('vi');
    const biTrung = tatCa.some(
      (t) => t.id !== boQuaId && lamSachTen(t.tenThuoc).toLocaleLowerCase('vi') === tenChuan,
    );
    if (biTrung) {
      throw new ConflictException('Tên thuốc này đã có trong danh mục.');
    }

    return { tenThuoc, donVi, gia: dto.price };
  }

  private async _luuAnToan(thuoc: Thuoc) {
    try {
      return await this.repoThuoc.save(thuoc);
    } catch (err: unknown) {
      if (laLoiTrungDb(err).trung) {
        throw new ConflictException('Tên thuốc này đã có trong danh mục.');
      }
      throw err;
    }
  }

  private _dinhDangThuoc(t: Thuoc) {
    return {
      id: t.id,
      name: t.tenThuoc,
      unit: t.donVi,
      price: Number(t.gia),
      active: Boolean(t.conBan),
    };
  }
}
