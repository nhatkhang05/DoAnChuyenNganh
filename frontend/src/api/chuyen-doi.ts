import type { AppointmentStatus, Gender, OtpPurpose, PaymentMethod, PrescriptionStatus, Role } from '../types'

// Một nơi duy nhất để đổi định dạng dữ liệu giữa API backend và giao diện.

export interface NguoiDungPhien {
  id: number
  name: string
  username: string
  email: string
  role: Role
}

export interface NguoiDungApi {
  id: number
  tenDangNhap: string
  email: string
  hoTen: string
  vaiTro: string | null
}

// Ngày: API YYYY-MM-DD -> giao diện dd/MM/yyyy
export function ngayApiSangGiaoDien(ngay: string): string {
  if (!ngay) return ''
  const phanNgay = ngay.slice(0, 10)
  const parts = phanNgay.split('-')
  if (parts.length !== 3) return ngay
  const [y, m, d] = parts
  return `${d.padStart(2, '0')}/${m.padStart(2, '0')}/${y}`
}

// Ngày: giao diện dd/MM/yyyy -> API YYYY-MM-DD
export function ngayGiaoDienSangApi(ngay: string): string {
  if (!ngay) return ''
  const parts = ngay.trim().split('/')
  if (parts.length !== 3) return ngay
  const [d, m, y] = parts
  return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`
}

const dinhDangNgayVN = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

// Ngày hôm nay theo giờ Việt Nam: YYYY-MM-DD (dùng cho API / input[type="date"])
export function homNayApi(): string {
  return dinhDangNgayVN.format(new Date())
}

// Ngày hôm nay theo giờ Việt Nam: dd/MM/yyyy (dùng để hiển thị)
export function homNayGiaoDien(): string {
  return ngayApiSangGiaoDien(homNayApi())
}

const dinhDangGioVN = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Ho_Chi_Minh',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

// Giờ hiện tại theo giờ Việt Nam: HH:mm
export function gioHienTaiApi(): string {
  return dinhDangGioVN.format(new Date())
}

// Giờ ghi nhận (ISO UTC như 2026-11-30T10:08:16.656Z hoặc TIME HH:mm:ss) -> HH:mm theo giờ Việt Nam
export function gioGhiNhanSangHHmm(thoiGian: string | null | undefined): string {
  if (!thoiGian) return ''
  if (/^\d{2}:\d{2}(:\d{2})?$/.test(thoiGian)) return thoiGian.slice(0, 5)
  const d = new Date(thoiGian)
  if (Number.isNaN(d.getTime())) return ''
  return dinhDangGioVN.format(d)
}

// Ngày giờ ghi nhận (ISO UTC) -> "HH:mm · dd/MM/yyyy" theo giờ Việt Nam
export function ngayGioGhiNhanSangGiaoDien(thoiGian: string | null | undefined): string {
  if (!thoiGian) return ''
  const d = new Date(thoiGian)
  if (Number.isNaN(d.getTime())) return ''
  return `${dinhDangGioVN.format(d)} · ${ngayApiSangGiaoDien(dinhDangNgayVN.format(d))}`
}

const bangVaiTroTuApi: Record<string, Role> = {
  BENH_NHAN: 'patient',
  LE_TAN: 'receptionist',
  BAC_SI: 'doctor',
  DUOC_SI: 'pharmacist',
  THU_NGAN: 'cashier',
  ADMIN: 'admin',
}

const bangVaiTroSangApi: Record<Role, string> = {
  patient: 'BENH_NHAN',
  receptionist: 'LE_TAN',
  doctor: 'BAC_SI',
  pharmacist: 'DUOC_SI',
  cashier: 'THU_NGAN',
  admin: 'ADMIN',
}

export function vaiTroTuApi(vaiTro: string | null | undefined): Role {
  if (vaiTro && vaiTro in bangVaiTroTuApi) return bangVaiTroTuApi[vaiTro]
  throw new Error(`Vai trò không hợp lệ: ${String(vaiTro)}`)
}

export function vaiTroSangApi(role: Role): string {
  return bangVaiTroSangApi[role]
}

// Trạng thái lịch hẹn
export function trangThaiLichTuApi(trangThai: string): AppointmentStatus {
  return trangThaiLichChiTietTuApi(trangThai).status
}

export function trangThaiLichChiTietTuApi(trangThai: string): { status: AppointmentStatus; khongDen: boolean } {
  switch (trangThai) {
    case 'DA_DAT':
      return { status: 'booked', khongDen: false }
    case 'DA_DEN':
    case 'DANG_KHAM':
      return { status: 'arrived', khongDen: false }
    case 'DA_KHAM':
      return { status: 'done', khongDen: false }
    case 'KHONG_DEN':
      return { status: 'cancelled', khongDen: true }
    case 'DA_HUY':
    default:
      return { status: 'cancelled', khongDen: false }
  }
}

export function trangThaiLichSangApi(status: AppointmentStatus): string {
  const map: Record<AppointmentStatus, string> = {
    booked: 'DA_DAT',
    arrived: 'DA_DEN',
    done: 'DA_KHAM',
    cancelled: 'DA_HUY',
  }
  return map[status]
}

// Giới tính: backend dùng NAM / NU / null
export function gioiTinhTuApi(gioiTinh: string | null | undefined): Gender | null {
  if (gioiTinh === 'NAM') return 'male'
  if (gioiTinh === 'NU') return 'female'
  return null
}

export function gioiTinhSangApi(gender: Gender | null | undefined): 'NAM' | 'NU' | null {
  if (gender === 'male') return 'NAM'
  if (gender === 'female') return 'NU'
  return null
}

// Tiền luôn là số
export function soTienTuApi(giaTri: unknown): number {
  if (giaTri === null || giaTri === undefined || giaTri === '') return 0
  const n = Number(giaTri)
  return Number.isFinite(n) ? n : 0
}

export function hinhThucThanhToanTuApi(method: string | null | undefined): PaymentMethod | null {
  if (!method) return null
  if (method === 'TIEN_MAT' || method === 'cash') return 'cash'
  if (method === 'CHUYEN_KHOAN' || method === 'transfer') return 'transfer'
  if (method === 'THE' || method === 'card') return 'card'
  return null
}

export function trangThaiDonTuApi(status: string | null | undefined): PrescriptionStatus | null {
  if (status === 'new' || status === 'waitingPay' || status === 'paid' || status === 'delivered') {
    return status
  }
  return null
}

export function mucDichOtpSangApi(purpose: OtpPurpose): 'DANG_KY' | 'QUEN_MAT_KHAU' {
  return purpose === 'register' ? 'DANG_KY' : 'QUEN_MAT_KHAU'
}

export function nguoiDungTuApi(api: NguoiDungApi): NguoiDungPhien {
  return {
    id: api.id,
    name: api.hoTen,
    username: api.tenDangNhap,
    email: api.email,
    role: vaiTroTuApi(api.vaiTro),
  }
}
