// Các hàm kiểm tra dữ liệu nhập vào. Mỗi hàm chỉ làm 1 việc nhỏ để dễ đọc.
import { homNayGiaoDien } from '../api/chuyen-doi'
import { MIN_PASSWORD_LENGTH } from '../config'

export const chiLaySo = (s: string) => s.replace(/\D/g, '')

// Bỏ khoảng trắng thừa: "  Nguyễn   Văn  An " -> "Nguyễn Văn An"
export const lamSachTen = (s: string) => s.trim().replace(/\s+/g, ' ')

// So sánh 2 tên không phân biệt hoa thường
export const cungTen = (a: string, b: string) => lamSachTen(a).toLocaleLowerCase('vi') === lamSachTen(b).toLocaleLowerCase('vi')

// Số điện thoại Việt Nam: 10 chữ số, bắt đầu bằng 0. Cho phép gõ có khoảng trắng.
export const laSoDienThoaiHopLe = (s: string) => /^0\d{9}$/.test(chiLaySo(s))

// Lưu và hiển thị dạng "0901 234 567"
export function dinhDangSoDienThoai(s: string): string {
  const d = chiLaySo(s)
  return `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}`
}

export const cungSoDienThoai = (a: string, b: string) => chiLaySo(a) === chiLaySo(b)

export const chuanHoaEmail = (s: string) => s.trim().toLowerCase()
export const laEmailHopLe = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim())

// Tên đăng nhập: 4-30 ký tự, chỉ gồm chữ thường không dấu, số, dấu chấm, gạch dưới
export const chuanHoaTenDangNhap = (s: string) => s.trim().toLowerCase()
export const laTenDangNhapHopLe = (s: string) => /^[a-z0-9._]{4,30}$/.test(s)

export const laMatKhauHopLe = (s: string) => s.length >= MIN_PASSWORD_LENGTH && s.length <= 50

export function laNamSinhHopLe(y: number): boolean {
  const thisYear = Number(homNayGiaoDien().split('/')[2])
  return Number.isInteger(y) && y >= 1900 && y <= thisYear
}

// Giá tiền: số nguyên, không âm, không quá 100 triệu
export const laGiaHopLe = (n: number) => Number.isInteger(n) && n >= 0 && n <= 100_000_000

// Bỏ dấu tiếng Việt để làm tên đăng nhập: "Nguyễn Minh Anh" -> "nguyenminhanh"
export const boDau = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
