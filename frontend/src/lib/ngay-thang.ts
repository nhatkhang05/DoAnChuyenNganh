// Ngày trong hệ thống được lưu dạng chữ "dd/MM/yyyy" (vd: 26/10/2026), giờ dạng "HH:mm".
import { BOOKING_DAYS, TODAY } from '../config'
import type { RecheckOption } from '../types'

const pad = (n: number) => String(n).padStart(2, '0')

// Dùng giờ UTC cho tất cả để không bị lệch ngày do múi giờ.
export function docNgay(s: string): Date {
  const [d, m, y] = s.split('/').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

export function dinhDangNgay(d: Date): string {
  return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`
}

export function congNgay(s: string, n: number): string {
  const d = docNgay(s)
  d.setUTCDate(d.getUTCDate() + n)
  return dinhDangNgay(d)
}

export function congThang(s: string, n: number): string {
  const d = docNgay(s)
  d.setUTCMonth(d.getUTCMonth() + n)
  return dinhDangNgay(d)
}

// < 0: a trước b, 0: cùng ngày, > 0: a sau b
export const soSanhNgay = (a: string, b: string) => docNgay(a).getTime() - docNgay(b).getTime()

const DOW = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
export const nhanThu = (s: string) => DOW[docNgay(s).getUTCDay()]

// Giờ hiện tại của máy, dạng HH:mm (dùng làm giờ đến của khách vãng lai)
export function gioHienTai(): string {
  const n = new Date()
  return `${pad(n.getHours())}:${pad(n.getMinutes())}`
}

// Các ngày cho phép đặt lịch: từ hôm nay trở đi, đủ BOOKING_DAYS ngày
export function cacNgayDatLich() {
  return Array.from({ length: BOOKING_DAYS }, (_, i) => {
    const ngayKham = congNgay(TODAY, i)
    return { date: ngayKham, dow: nhanThu(ngayKham), day: ngayKham.slice(0, 2) }
  })
}

// Danh sách các ngày trong khoảng [tuNgay, denNgay] (định dạng dd/MM/yyyy)
export function cacNgayTrongKhoang(tuNgay: string, denNgay: string) {
  if (!tuNgay || !denNgay || soSanhNgay(tuNgay, denNgay) > 0) return []
  const ketQua: { date: string; dow: string; day: string }[] = []
  let cur = tuNgay
  for (let i = 0; i < 31 && soSanhNgay(cur, denNgay) <= 0; i++) {
    ketQua.push({ date: cur, dow: nhanThu(cur), day: cur.slice(0, 2) })
    cur = congNgay(cur, 1)
  }
  return ketQua
}

export const laNgayDatDuoc = (ngayKham: string) => cacNgayDatLich().some((d) => d.date === ngayKham)

// Ngày hẹn tái khám = ngày khám + 1 tuần / 2 tuần / 1 tháng. Không hẹn thì trả về null.
export function ngayTaiKham(visitDate: string, option: RecheckOption): string | null {
  if (option === '1w') return congNgay(visitDate, 7)
  if (option === '2w') return congNgay(visitDate, 14)
  if (option === '1m') return congThang(visitDate, 1)
  return null
}
