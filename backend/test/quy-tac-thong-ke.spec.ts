/**
 * Test Vitest cho các hàm thuần thống kê (bước 07b).
 * Chạy: cd backend && npx vitest run test/quy-tac-thong-ke.spec.ts
 */
import { describe, it, expect } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import {
  chiaTuanTrongThang,
  khoangThongKe,
  nhanThuTrongTuan,
} from '../src/dung-chung/quy-tac-thong-ke.js';

describe('quy-tac-thong-ke', () => {
  describe('khoangThongKe', () => {
    it('tính đúng 3 khoảng ngày từ hôm nay 2026-11-30 và mặc định today', () => {
      expect(khoangThongKe(undefined, '2026-11-30')).toEqual({
        from: '2026-11-30',
        to: '2026-11-30',
      });
      expect(khoangThongKe('today', '2026-11-30')).toEqual({
        from: '2026-11-30',
        to: '2026-11-30',
      });
      expect(khoangThongKe('week', '2026-11-30')).toEqual({
        from: '2026-11-24',
        to: '2026-11-30',
      });
      expect(khoangThongKe('month', '2026-11-30')).toEqual({
        from: '2026-11-01',
        to: '2026-11-30',
      });
    });

    it('xử lý đúng mốc đầu tháng và đầu năm', () => {
      expect(khoangThongKe('week', '2026-12-01')).toEqual({
        from: '2026-11-25',
        to: '2026-12-01',
      });
      expect(khoangThongKe('month', '2026-12-01')).toEqual({
        from: '2026-12-01',
        to: '2026-12-01',
      });
      expect(khoangThongKe('week', '2026-01-01')).toEqual({
        from: '2025-12-26',
        to: '2026-01-01',
      });
      expect(khoangThongKe('month', '2026-01-01')).toEqual({
        from: '2026-01-01',
        to: '2026-01-01',
      });
    });

    it('ném 400 khi range không hợp lệ', () => {
      expect(() => khoangThongKe('year', '2026-11-30')).toThrow(BadRequestException);
      expect(() => khoangThongKe('year', '2026-11-30')).toThrow('Khoảng thống kê không hợp lệ.');
    });
  });

  describe('nhanThuTrongTuan', () => {
    it('trả đúng nhãn T2..T7 và CN theo lịch', () => {
      expect(nhanThuTrongTuan('2026-11-23')).toBe('T2');
      expect(nhanThuTrongTuan('2026-11-24')).toBe('T3');
      expect(nhanThuTrongTuan('2026-11-25')).toBe('T4');
      expect(nhanThuTrongTuan('2026-11-26')).toBe('T5');
      expect(nhanThuTrongTuan('2026-11-27')).toBe('T6');
      expect(nhanThuTrongTuan('2026-11-28')).toBe('T7');
      expect(nhanThuTrongTuan('2026-11-29')).toBe('CN');
      expect(nhanThuTrongTuan('2026-11-30')).toBe('T2');
    });
  });

  describe('chiaTuanTrongThang', () => {
    it('chia đúng ranh giới ngày 7/8, 21/22 và ngày 31 vào Tuần 4', () => {
      expect(chiaTuanTrongThang('2026-11-01', '2026-11-07')).toEqual([
        { label: 'Tuần 1', tuNgay: '2026-11-01', denNgay: '2026-11-07' },
      ]);
      expect(chiaTuanTrongThang('2026-11-01', '2026-11-08')).toEqual([
        { label: 'Tuần 1', tuNgay: '2026-11-01', denNgay: '2026-11-07' },
        { label: 'Tuần 2', tuNgay: '2026-11-08', denNgay: '2026-11-08' },
      ]);
      expect(chiaTuanTrongThang('2026-11-01', '2026-11-21')).toEqual([
        { label: 'Tuần 1', tuNgay: '2026-11-01', denNgay: '2026-11-07' },
        { label: 'Tuần 2', tuNgay: '2026-11-08', denNgay: '2026-11-14' },
        { label: 'Tuần 3', tuNgay: '2026-11-15', denNgay: '2026-11-21' },
      ]);
      expect(chiaTuanTrongThang('2026-11-01', '2026-11-22')).toEqual([
        { label: 'Tuần 1', tuNgay: '2026-11-01', denNgay: '2026-11-07' },
        { label: 'Tuần 2', tuNgay: '2026-11-08', denNgay: '2026-11-14' },
        { label: 'Tuần 3', tuNgay: '2026-11-15', denNgay: '2026-11-21' },
        { label: 'Tuần 4', tuNgay: '2026-11-22', denNgay: '2026-11-22' },
      ]);
      expect(chiaTuanTrongThang('2026-12-01', '2026-12-31')).toEqual([
        { label: 'Tuần 1', tuNgay: '2026-12-01', denNgay: '2026-12-07' },
        { label: 'Tuần 2', tuNgay: '2026-12-08', denNgay: '2026-12-14' },
        { label: 'Tuần 3', tuNgay: '2026-12-15', denNgay: '2026-12-21' },
        { label: 'Tuần 4', tuNgay: '2026-12-22', denNgay: '2026-12-31' },
      ]);
    });
  });
});
