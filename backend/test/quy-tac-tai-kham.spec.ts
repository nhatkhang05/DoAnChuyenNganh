import { describe, expect, it } from 'vitest';
import { layLuaChonTaiKham, tinhNgayTaiKham } from '../src/dung-chung/quy-tac-tai-kham.js';

describe('tinhNgayTaiKham và layLuaChonTaiKham', () => {
  it('tính đúng 1w, 2w, 1m, none cho ngày bình thường', () => {
    expect(tinhNgayTaiKham('2026-12-10', '1w')).toBe('2026-12-17');
    expect(tinhNgayTaiKham('2026-12-10', '2w')).toBe('2026-12-24');
    expect(tinhNgayTaiKham('2026-12-10', '1m')).toBe('2027-01-10');
    expect(tinhNgayTaiKham('2026-12-10', 'none')).toBeNull();
  });

  it('1m với cuối tháng thiếu ngày sẽ lấy ngày cuối tháng sau (thường & năm nhuận)', () => {
    expect(tinhNgayTaiKham('2026-01-31', '1m')).toBe('2026-02-28');
    expect(tinhNgayTaiKham('2028-01-31', '1m')).toBe('2028-02-29');
    expect(tinhNgayTaiKham('2026-03-31', '1m')).toBe('2026-04-30');
  });

  it('layLuaChonTaiKham suy ngược đúng cả 4 lựa chọn', () => {
    expect(layLuaChonTaiKham('2026-12-10', null)).toBe('none');
    expect(layLuaChonTaiKham('2026-12-10', '2026-12-17')).toBe('1w');
    expect(layLuaChonTaiKham('2026-12-10', '2026-12-24')).toBe('2w');
    expect(layLuaChonTaiKham('2026-12-10', '2027-01-10')).toBe('1m');
    expect(layLuaChonTaiKham('2026-01-31', '2026-02-28')).toBe('1m');
    expect(layLuaChonTaiKham('2026-12-10', '2026-12-20')).toBe('none');
  });
});
