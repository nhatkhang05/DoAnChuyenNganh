// Các hàm thuần tính toán và suy ngược ngày tái khám (không phụ thuộc múi giờ máy).

export type LuaChonTaiKham = 'none' | '1w' | '2w' | '1m';

function dinhDangNgayUtc(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const ng = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${ng}`;
}

/**
 * Tính ngày tái khám dạng 'YYYY-MM-DD' từ ngày khám và lựa chọn:
 * - none: không hẹn tái khám (trả null)
 * - 1w / 2w: cộng thêm 7 hoặc 14 ngày
 * - 1m: cùng ngày ở tháng sau; nếu tháng sau không có ngày đó thì lấy ngày cuối tháng
 */
export function tinhNgayTaiKham(ngayKham: string, luaChon: LuaChonTaiKham): string | null {
  if (luaChon === 'none') return null;
  const [nam, thang, ng] = ngayKham.split('-').map(Number);

  if (luaChon === '1w') {
    return dinhDangNgayUtc(new Date(Date.UTC(nam, thang - 1, ng + 7)));
  }
  if (luaChon === '2w') {
    return dinhDangNgayUtc(new Date(Date.UTC(nam, thang - 1, ng + 14)));
  }

  // Lấy ngày 0 của tháng kế tiếp nữa để biết tổng số ngày của tháng đích
  const ngayCuoiThangSau = new Date(Date.UTC(nam, thang + 1, 0)).getUTCDate();
  const ngayDich = Math.min(ng, ngayCuoiThangSau);
  return dinhDangNgayUtc(new Date(Date.UTC(nam, thang, ngayDich)));
}

/** Suy ngược lựa chọn tái khám ('none' | '1w' | '2w' | '1m') từ ngày khám và ngày tái khám đã lưu. */
export function layLuaChonTaiKham(
  ngayKham: string,
  ngayTaiKham: string | null,
): LuaChonTaiKham {
  if (!ngayTaiKham) return 'none';
  for (const luaChon of ['1w', '2w', '1m'] as const) {
    if (tinhNgayTaiKham(ngayKham, luaChon) === ngayTaiKham) {
      return luaChon;
    }
  }
  return 'none';
}
