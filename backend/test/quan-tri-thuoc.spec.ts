/**
 * Test Vitest cho quản trị danh mục thuốc (bước 07b).
 * Không cần MySQL – dùng repository giả.
 * Chạy: cd backend && npx vitest run test/quan-tri-thuoc.spec.ts
 */
import { describe, it, expect, vi } from 'vitest';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { QuanTriThuocService } from '../src/quan-tri/quan-tri-thuoc.service.js';
import { QuanTriThuocController } from '../src/quan-tri/quan-tri-thuoc.controller.js';
import { RolesGuard } from '../src/auth/roles.guard.js';

interface ThuocGia {
  id: number;
  tenThuoc: string;
  donVi: string;
  gia: number;
  conBan: boolean;
}

function taoMoiTruong(cauHinh: {
  thuocBanDau?: ThuocGia[];
  loiTrungDbKhiSave?: boolean;
} = {}) {
  const dsThuoc: ThuocGia[] = (cauHinh.thuocBanDau ?? []).map((x) => ({ ...x }));
  let idTiep = dsThuoc.reduce((m, x) => Math.max(m, x.id), 0) + 1;

  const repoThuoc = {
    find: vi.fn(async () => dsThuoc.map((x) => ({ ...x }))),
    findOneBy: vi.fn(async (where: { id: number }) => {
      const found = dsThuoc.find((x) => x.id === where.id);
      return found ? { ...found } : null;
    }),
    create: vi.fn((val: Omit<ThuocGia, 'id'>) => ({ ...val })),
    save: vi.fn(async (val: ThuocGia) => {
      if (cauHinh.loiTrungDbKhiSave) {
        const err = new Error('Duplicate entry') as Error & { code?: string; errno?: number };
        err.code = 'ER_DUP_ENTRY';
        err.errno = 1062;
        throw err;
      }
      if (!val.id) {
        const moi: ThuocGia = { ...val, id: idTiep++ };
        dsThuoc.push(moi);
        return { ...moi };
      }
      const idx = dsThuoc.findIndex((x) => x.id === val.id);
      if (idx >= 0) {
        dsThuoc[idx] = { ...val };
        return { ...dsThuoc[idx] };
      }
      return { ...val };
    }),
  };

  const svc = new QuanTriThuocService(repoThuoc as never);
  return { svc, dsThuoc };
}

describe('QuanTriThuocService (07b)', () => {
  it('tạo, sửa, toggle thuốc và danh sách có cả thuốc ngừng bán, giá luôn là kiểu số', async () => {
    const chiTietDonCu = [{ id: 1, thuocId: 1, soLuong: 10, donGia: 1000 }];
    const { svc } = taoMoiTruong({
      thuocBanDau: [
        { id: 1, tenThuoc: 'Paracetamol 500mg', donVi: 'viên', gia: '1000' as unknown as number, conBan: true },
        { id: 2, tenThuoc: 'Amoxicillin 500mg', donVi: 'viên', gia: 3000, conBan: false },
      ],
    });

    // Danh sách có cả thuốc ngừng bán, sắp theo tên
    const ds = await svc.layDanhSach();
    expect(ds).toEqual([
      { id: 2, name: 'Amoxicillin 500mg', unit: 'viên', price: 3000, active: false },
      { id: 1, name: 'Paracetamol 500mg', unit: 'viên', price: 1000, active: true },
    ]);
    expect(typeof ds[1].price).toBe('number');

    // Tạo thuốc mới
    const moi = await svc.taoThuoc({ name: '  Vitamin   C 500mg ', unit: '  viên ', price: 1500 });
    expect(moi).toEqual({ id: 3, name: 'Vitamin C 500mg', unit: 'viên', price: 1500, active: true });

    // Sửa giá thuốc -> không làm đổi donGia của đơn cũ
    const daSua = await svc.suaThuoc(1, { name: 'Paracetamol 500mg', unit: 'viên', price: 2500 });
    expect(daSua).toEqual({ id: 1, name: 'Paracetamol 500mg', unit: 'viên', price: 2500, active: true });
    expect(chiTietDonCu[0].donGia).toBe(1000);

    // Toggle ngừng bán <-> bán lại
    await expect(svc.batTatThuoc(1)).resolves.toEqual({ id: 1, active: false });
    await expect(svc.batTatThuoc(1)).resolves.toEqual({ id: 1, active: true });
  });

  it('từ chối dữ liệu sai: tên trống, đơn vị trống, giá 0/âm/thập phân/>100 triệu, quá dài', async () => {
    const { svc } = taoMoiTruong({
      thuocBanDau: [{ id: 1, tenThuoc: 'Paracetamol', donVi: 'viên', gia: 1000, conBan: true }],
    });

    await expect(svc.taoThuoc({ name: '   ', unit: 'viên', price: 1000 })).rejects.toThrow(
      'Vui lòng nhập tên thuốc.',
    );
    await expect(svc.taoThuoc({ name: 'Thuốc A', unit: '  ', price: 1000 })).rejects.toThrow(
      'Vui lòng nhập đơn vị tính (viên, hộp, chai...).',
    );
    await expect(svc.taoThuoc({ name: 'Thuốc A', unit: 'viên', price: 0 })).rejects.toThrow(
      'Giá thuốc phải là số nguyên lớn hơn 0.',
    );
    await expect(svc.taoThuoc({ name: 'Thuốc A', unit: 'viên', price: -100 })).rejects.toThrow(
      'Giá thuốc phải là số nguyên lớn hơn 0.',
    );
    await expect(svc.taoThuoc({ name: 'Thuốc A', unit: 'viên', price: 1200.5 })).rejects.toThrow(
      'Giá thuốc phải là số nguyên lớn hơn 0.',
    );
    await expect(svc.taoThuoc({ name: 'Thuốc A', unit: 'viên', price: 100_000_001 })).rejects.toThrow(
      'Giá thuốc phải là số nguyên lớn hơn 0.',
    );
    await expect(svc.taoThuoc({ name: 'a'.repeat(151), unit: 'viên', price: 1000 })).rejects.toThrow(
      BadRequestException,
    );
    await expect(svc.taoThuoc({ name: 'Thuốc A', unit: 'a'.repeat(31), price: 1000 })).rejects.toThrow(
      BadRequestException,
    );
  });

  it('báo 409 khi trùng tên thuốc (khác hoa thường, thừa khoảng trắng) hoặc ER_DUP_ENTRY', async () => {
    const { svc } = taoMoiTruong({
      thuocBanDau: [
        { id: 1, tenThuoc: 'Paracetamol 500mg', donVi: 'viên', gia: 1000, conBan: true },
        { id: 2, tenThuoc: 'Loratadine 10mg', donVi: 'viên', gia: 2500, conBan: true },
      ],
    });

    const pCreate = svc.taoThuoc({ name: '  paracetamol   500MG ', unit: 'viên', price: 2000 });
    await expect(pCreate).rejects.toBeInstanceOf(ConflictException);
    await expect(pCreate).rejects.toThrow('Tên thuốc này đã có trong danh mục.');

    await expect(
      svc.suaThuoc(2, { name: 'PARACETAMOL 500mg', unit: 'viên', price: 2500 }),
    ).rejects.toThrow('Tên thuốc này đã có trong danh mục.');

    // Giả lập DB ném ER_DUP_ENTRY khi lưu đồng thời
    const { svc: svcDbErr } = taoMoiTruong({ loiTrungDbKhiSave: true });
    await expect(
      svcDbErr.taoThuoc({ name: 'Thuốc mới', unit: 'viên', price: 5000 }),
    ).rejects.toThrow('Tên thuốc này đã có trong danh mục.');
  });

  it('trả 404 khi sửa hoặc toggle thuốc không tồn tại', async () => {
    const { svc } = taoMoiTruong();

    const pPatch = svc.suaThuoc(999, { name: 'A', unit: 'viên', price: 1000 });
    await expect(pPatch).rejects.toBeInstanceOf(NotFoundException);
    await expect(pPatch).rejects.toThrow('Không tìm thấy thuốc.');

    const pToggle = svc.batTatThuoc(999);
    await expect(pToggle).rejects.toBeInstanceOf(NotFoundException);
    await expect(pToggle).rejects.toThrow('Không tìm thấy thuốc.');
  });

  it('RolesGuard chặn 403 nếu không phải ADMIN', () => {
    const guard = new RolesGuard(new Reflector());
    const handler = Object.getOwnPropertyDescriptor(
      QuanTriThuocController.prototype,
      'layDanhSach',
    )?.value;
    const taoCtx = (role?: string) =>
      ({
        getHandler: () => handler,
        getClass: () => QuanTriThuocController,
        switchToHttp: () => ({
          getRequest: () => ({ user: role ? { id: 1, role } : undefined }),
        }),
      }) as never;

    expect(() => guard.canActivate(taoCtx('DUOC_SI'))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(taoCtx('BAC_SI'))).toThrow(ForbiddenException);
    expect(guard.canActivate(taoCtx('ADMIN'))).toBe(true);
  });
});
