import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ThongBao } from './thong-bao.entity.js';

@Injectable()
export class ThongBaoService {
  constructor(
    @InjectRepository(ThongBao) private readonly repoThongBao: Repository<ThongBao>,
  ) { }

  // ---- Lấy thông báo của người đang đăng nhập (mới nhất trước, kèm số chưa đọc) ----
  async layDanhSachCuaToi(taiKhoanId: number) {
    const danhSach = await this.repoThongBao.find({
      where: { taiKhoanId },
      order: { ngayTao: 'DESC', id: 'DESC' },
    });

    const unreadCount = danhSach.filter((tb) => !tb.daDoc).length;
    return {
      unreadCount,
      items: danhSach.map((tb) => ({
        id: tb.id,
        type: tb.loai,
        content: tb.noiDung,
        read: tb.daDoc,
        createdAt: tb.ngayTao,
      })),
    };
  }

  // ---- Đánh dấu đã đọc (chỉ thông báo của chính mình, không thì 404) ----
  async danhDauDaDoc(id: number, taiKhoanId: number) {
    const tb = await this.repoThongBao.findOneBy({ id, taiKhoanId });
    if (!tb) throw new NotFoundException('Không tìm thấy thông báo.');

    if (!tb.daDoc) {
      tb.daDoc = true;
      await this.repoThongBao.save(tb);
    }

    return { id: tb.id, read: tb.daDoc };
  }
}
