// Ngày trong hệ thống được lưu dạng chữ "dd/MM/yyyy" (vd: 26/10/2026), giờ dạng "HH:mm".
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

// Ngày hẹn tái khám = ngày khám + 1 tuần / 2 tuần / 1 tháng. Không hẹn thì trả về null.
export function ngayTaiKham(visitDate: string, option: RecheckOption): string | null {
  if (option === '1w') return congNgay(visitDate, 7)
  if (option === '2w') return congNgay(visitDate, 14)
  if (option === '1m') return congThang(visitDate, 1)
  return null
}

// ---- Tiện ích ngày dạng API (YYYY-MM-DD) cho bảng tuần ----

function docNgayApi(ngayApi: string): Date {
  const [y, m, d] = ngayApi.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

function dinhDangNgayApi(d: Date): string {
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}

export function congNgayApi(ngayApi: string, n: number): string {
  const d = docNgayApi(ngayApi)
  d.setUTCDate(d.getUTCDate() + n)
  return dinhDangNgayApi(d)
}

export function thuHaiCuaTuanApi(ngayApi: string): string {
  const d = docNgayApi(ngayApi)
  const thu = d.getUTCDay()
  const lech = thu === 0 ? -6 : 1 - thu
  d.setUTCDate(d.getUTCDate() + lech)
  return dinhDangNgayApi(d)
}

export function laChuNhatApi(ngayApi: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ngayApi)) return false
  return docNgayApi(ngayApi).getUTCDay() === 0
}

const TEN_THU_DAY_DU = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7']

export function tenThuApi(ngayApi: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ngayApi)) return ''
  return TEN_THU_DAY_DU[docNgayApi(ngayApi).getUTCDay()] ?? ''
}
