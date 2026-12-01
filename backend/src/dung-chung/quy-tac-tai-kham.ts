
export type LuaChonTaiKham = 'none' | '1w' | '2w' | '1m';

function dinhDangNgayUtc(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const ng = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${ng}`;
}


export function tinhNgayTaiKham(ngayKham: string, luaChon: LuaChonTaiKham): string | null {
  if (luaChon === 'none') return null;
  const [nam, thang, ng] = ngayKham.split('-').map(Number);

  if (luaChon === '1w') {
    return dinhDangNgayUtc(new Date(Date.UTC(nam, thang - 1, ng + 7)));
  }
  if (luaChon === '2w') {
    return dinhDangNgayUtc(new Date(Date.UTC(nam, thang - 1, ng + 14)));
  }

  const ngayCuoiThangSau = new Date(Date.UTC(nam, thang + 1, 0)).getUTCDate();
  const ngayDich = Math.min(ng, ngayCuoiThangSau);
  return dinhDangNgayUtc(new Date(Date.UTC(nam, thang, ngayDich)));
}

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
