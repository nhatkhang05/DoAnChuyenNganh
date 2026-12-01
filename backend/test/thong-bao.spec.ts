/**
 * Test Vitest cho ThongBaoService (GET /notifications, POST /notifications/:id/read).
 */
import { describe, it, expect, vi } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { ThongBaoService } from '../src/thong-bao/thong-bao.service.js';

interface ThongBaoBoNho {
  id: number;
  taiKhoanId: number;
  loai: string;
  noiDung: string;
  daDoc: boolean;
  ngayTao: Date;
}

function taoService(duLieuBanDau: ThongBaoBoNho[]) {
  const ds = duLieuBanDau.map((tb) => ({ ...tb }));
  const repo = {
    find: vi.fn(async (opts: { where: { taiKhoanId: number } }) =>
      ds
        .filter((tb) => tb.taiKhoanId === opts.where.taiKhoanId)
        .sort((a, b) => b.ngayTao.getTime() - a.ngayTao.getTime() || b.id - a.id),
    ),
    findOneBy: vi.fn(async (where: { id: number; taiKhoanId: number }) =>
      ds.find((tb) => tb.id === where.id && tb.taiKhoanId === where.taiKhoanId) ?? null,
    ),
    save: vi.fn(async (tb: ThongBaoBoNho) => {
      const idx = ds.findIndex((x) => x.id === tb.id);
      if (idx >= 0) ds[idx] = { ...tb };
      return tb;
    }),
  };

  return { svc: new ThongBaoService(repo as any), ds };
}

describe('ThongBaoService', () => {
  it('lấy danh sách thông báo mới nhất trước, đúng số chưa đọc, chỉ thấy của chính mình', async () => {
    const { svc } = taoService([
      {
        id: 1, taiKhoanId: 10, loai: 'BAC_SI_NGHI', noiDung: 'Thông báo cũ',
        daDoc: true, ngayTao: new Date('2026-11-24T08:00:00Z'),
      },
      {
        id: 2, taiKhoanId: 10, loai: 'BAC_SI_NGHI', noiDung: 'Thông báo mới',
        daDoc: false, ngayTao: new Date('2026-11-24T09:00:00Z'),
      },
      {
        id: 3, taiKhoanId: 20, loai: 'BAC_SI_NGHI', noiDung: 'Của người khác',
        daDoc: false, ngayTao: new Date('2026-11-24T10:00:00Z'),
      },
    ]);

    const kq = await svc.layDanhSachCuaToi(10);
    expect(kq.unreadCount).toBe(1);
    expect(kq.items).toHaveLength(2);
    expect(kq.items[0]).toMatchObject({ id: 2, content: 'Thông báo mới', read: false });
    expect(kq.items[1]).toMatchObject({ id: 1, content: 'Thông báo cũ', read: true });
  });

  it('đánh dấu đã đọc thông báo của chính mình; của người khác thì 404', async () => {
    const { svc, ds } = taoService([
      {
        id: 5, taiKhoanId: 10, loai: 'BAC_SI_NGHI', noiDung: 'Nội dung',
        daDoc: false, ngayTao: new Date('2026-11-24T09:00:00Z'),
      },
      {
        id: 6, taiKhoanId: 20, loai: 'BAC_SI_NGHI', noiDung: 'Người khác',
        daDoc: false, ngayTao: new Date('2026-11-24T09:30:00Z'),
      },
    ]);

    const kq = await svc.danhDauDaDoc(5, 10);
    expect(kq).toEqual({ id: 5, read: true });
    expect(ds[0].daDoc).toBe(true);

    await expect(svc.danhDauDaDoc(6, 10)).rejects.toThrow(NotFoundException);
    await expect(svc.danhDauDaDoc(999, 10)).rejects.toThrow(NotFoundException);
  });
});
