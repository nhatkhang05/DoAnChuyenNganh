// Các hàm thuần cho khoảng ngày và chia cột thống kê (không phụ thuộc múi giờ máy)
import { BadRequestException } from '@nestjs/common';

export type KhoangThongKeLoai = 'today' | 'week' | 'month';

export interface MocThoiGianNgay {
  dauNgay: Date;
  cuoiNgay: Date;
}

export interface TuanTrongThang {
  label: string;
  tuNgay: string;
  denNgay: string;
}

const TEN_THU = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'] as const;

function dinhDangNgayUtc(d: Date): string {
  const nam = d.getUTCFullYear();
  const thang = String(d.getUTCMonth() + 1).padStart(2, '0');
  const ng = String(d.getUTCDate()).padStart(2, '0');
  return `${nam}-${thang}-${ng}`;
}

/** Tạo mốc Date 00:00:00.000 và 23:59:59.999 theo giờ địa phương từ chuỗi YYYY-MM-DD. */
export function khoangNgay(ngay: string): MocThoiGianNgay {
  const [nam, thang, ng] = ngay.split('-').map(Number);
  return {
    dauNgay: new Date(nam, thang - 1, ng, 0, 0, 0, 0),
    cuoiNgay: new Date(nam, thang - 1, ng, 23, 59, 59, 999),
  };
}

/** Cộng hoặc trừ số ngày trên chuỗi YYYY-MM-DD bằng UTC để tránh lệch múi giờ. */
export function congNgayChuoi(ngay: string, soNgay: number): string {
  const [nam, thang, ng] = ngay.split('-').map(Number);
  return dinhDangNgayUtc(new Date(Date.UTC(nam, thang - 1, ng + soNgay)));
}

/** Tính cặp ngày [from, to] cho thống kê theo mốc homNay (YYYY-MM-DD). */
export function khoangThongKe(
  range: string | undefined,
  homNay: string,
): { from: string; to: string } {
  const loai = range ?? 'today';
  if (loai === 'today') {
    return { from: homNay, to: homNay };
  }
  if (loai === 'week') {
    return { from: congNgayChuoi(homNay, -6), to: homNay };
  }
  if (loai === 'month') {
    return { from: `${homNay.slice(0, 7)}-01`, to: homNay };
  }
  throw new BadRequestException('Khoảng thống kê không hợp lệ.');
}

/** Trả về nhãn thứ trong tuần (T2..T7, CN) từ chuỗi ngày YYYY-MM-DD. */
export function nhanThuTrongTuan(ngay: string): string {
  const [nam, thang, ng] = ngay.split('-').map(Number);
  const thu = new Date(Date.UTC(nam, thang - 1, ng)).getUTCDay();
  return TEN_THU[thu];
}

/**
 * Chia tháng thành tối đa 4 tuần:
 * - ngày 1..7 -> Tuần 1, 8..14 -> Tuần 2, 15..21 -> Tuần 3, 22..hết -> Tuần 4.
 * Chỉ giữ các tuần đã bắt đầu tính đến denNgay.
 */
export function chiaTuanTrongThang(tuNgay: string, denNgay: string): TuanTrongThang[] {
  const thangNam = denNgay.slice(0, 7);
  const ngayDau = Number(tuNgay.slice(8, 10));
  const ngayCuoi = Number(denNgay.slice(8, 10));
  const cacMoc: Array<[string, number, number]> = [
    ['Tuần 1', 1, 7],
    ['Tuần 2', 8, 14],
    ['Tuần 3', 15, 21],
    ['Tuần 4', 22, 31],
  ];

  const ketQua: TuanTrongThang[] = [];
  for (const [label, bd, kt] of cacMoc) {
    if (ngayCuoi < bd) break;
    const tu = Math.max(ngayDau, bd);
    const den = Math.min(ngayCuoi, kt);
    ketQua.push({
      label,
      tuNgay: `${thangNam}-${String(tu).padStart(2, '0')}`,
      denNgay: `${thangNam}-${String(den).padStart(2, '0')}`,
    });
  }
  return ketQua;
}

/** Liệt kê toàn bộ chuỗi ngày YYYY-MM-DD từ tuNgay đến denNgay. */
export function lietKeNgay(tuNgay: string, denNgay: string): string[] {
  const ds: string[] = [];
  let hienTai = tuNgay;
  while (hienTai <= denNgay) {
    ds.push(hienTai);
    hienTai = congNgayChuoi(hienTai, 1);
  }
  return ds;
}

/** Chuyển giá trị Date (hoặc chuỗi) về chuỗi YYYY-MM-DD theo giờ địa phương. */
export function ngayChuoiDiaPhuong(tg: Date | string): string {
  const d = tg instanceof Date ? tg : new Date(tg);
  const nam = d.getFullYear();
  const thang = String(d.getMonth() + 1).padStart(2, '0');
  const ng = String(d.getDate()).padStart(2, '0');
  return `${nam}-${thang}-${ng}`;
}
