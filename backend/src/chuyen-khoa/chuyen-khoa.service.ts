import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ChuyenKhoa } from './chuyen-khoa.entity.js';

@Injectable()
export class ChuyenKhoaService {
  constructor(
    @InjectRepository(ChuyenKhoa) private readonly repoChuyenKhoa: Repository<ChuyenKhoa>,
  ) { }

  async layDanhSachHoatDong() {
    const danhSach = await this.repoChuyenKhoa.find({
      where: { hoatDong: true },
      order: { id: 'ASC' },
    });
    return danhSach.map((ck) => ({
      id: ck.id,
      name: ck.tenChuyenKhoa,
    }));
  }
}
