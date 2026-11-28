/**
 * Kiểm tra kết nối entity với DB thật.
 * Chạy: npm run test:entities (cần MySQL đang chạy và .env đúng)
 * Kết quả mong đợi: 6 vai trò, 5 chuyên khoa.
 */
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { VaiTro } from '../src/vai-tro/vai-tro.entity.js';
import { ChuyenKhoa } from '../src/chuyen-khoa/chuyen-khoa.entity.js';
import type { Repository } from 'typeorm';
import type { INestApplication } from '@nestjs/common';

let app: INestApplication;
let repoVaiTro: Repository<VaiTro>;
let repoChuyenKhoa: Repository<ChuyenKhoa>;

beforeAll(async () => {
  const module = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  app = module.createNestApplication();
  await app.init();

  repoVaiTro = module.get(getRepositoryToken(VaiTro));
  repoChuyenKhoa = module.get(getRepositoryToken(ChuyenKhoa));
});

afterAll(async () => {
  await app.close();
});

describe('Kiểm tra entity kết nối DB', () => {
  it('bảng vai_tro có đúng 6 vai trò', async () => {
    const soLuong = await repoVaiTro.count();
    expect(soLuong).toBe(6);
  });

  it('bảng chuyen_khoa có đúng 5 chuyên khoa', async () => {
    const soLuong = await repoChuyenKhoa.count();
    expect(soLuong).toBe(5);
  });

  it('tên các vai trò đúng thứ tự seed', async () => {
    const danhSach = await repoVaiTro.find({ order: { id: 'ASC' } });
    const maVaiTro = danhSach.map((v) => v.maVaiTro);
    expect(maVaiTro).toEqual([
      'BENH_NHAN', 'LE_TAN', 'BAC_SI', 'DUOC_SI', 'THU_NGAN', 'ADMIN',
    ]);
  });
});
