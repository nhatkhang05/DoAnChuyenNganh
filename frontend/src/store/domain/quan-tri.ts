// Đặc tả luật nghiệp vụ, backend đã làm giống hệt. Giao diện không import file này.
// Quản trị viên: tài khoản nhân viên, bác sĩ, thuốc.
import { DEFAULT_PASSWORD, specialties } from '../../config'
import { soSanhNgay } from '../../lib/ngay-thang'
import {
  lamSachTen, laEmailHopLe, laGiaHopLe, laTenDangNhapHopLe, chuanHoaEmail, chuanHoaTenDangNhap, boDau, cungTen,
} from '../../lib/kiem-tra'
import type { Account, ClinicDB, Doctor, Medicine, Role } from '../../types'
import { fail, nextId, ok, type Outcome } from '../result'
import { TODAY, accountUsage, doctorOfAccount, findAccount, needRole } from './tra-cuu'


const stripTitle = (s: string) => lamSachTen(s.replace(/^BS\.?\s*/i, ''))



export interface NhanVienInput {
  name: string
  username: string
  email: string
  role: Exclude<Role, 'patient'>
  specialty?: string
  price?: number
}

export function taoTaiKhoanNhanVien(db: ClinicDB, input: NhanVienInput): Outcome {
  const admin = needRole(db, 'admin')
  if (typeof admin === 'string') return fail(admin)

  const name = stripTitle(input.name)
  const username = chuanHoaTenDangNhap(input.username)
  const email = chuanHoaEmail(input.email)

  if (name.length < 2) return fail('Vui lòng nhập họ và tên nhân viên.')
  if (!laTenDangNhapHopLe(username)) return fail('Tên đăng nhập gồm 4-30 ký tự: chữ thường không dấu, số, dấu chấm hoặc gạch dưới.')
  if (!laEmailHopLe(email)) return fail('Địa chỉ Gmail chưa đúng định dạng.')
  if (db.accounts.some((a) => a.username.toLowerCase() === username)) return fail('Tên đăng nhập này đã tồn tại.')
  if (db.accounts.some((a) => a.email.toLowerCase() === email)) return fail('Gmail này đã được dùng cho tài khoản khác.')

  const taiKhoan: Account = { id: nextId(db.accounts), name, username, password: DEFAULT_PASSWORD, email, role: input.role, locked: false, lastLoginAt: null }

  let doctors = db.doctors
  if (input.role === 'doctor') {
    if (!input.specialty || !specialties.includes(input.specialty)) return fail('Vui lòng chọn chuyên khoa của bác sĩ.')
    if (input.price === undefined || !laGiaHopLe(input.price)) return fail('Tiền khám phải là số nguyên từ 0 đến 100.000.000.')
    const bacSi: Doctor = { id: nextId(db.doctors), accountId: taiKhoan.id, specialty: input.specialty, price: input.price }
    doctors = [...db.doctors, bacSi]
  }
  return ok({ ...db, accounts: [...db.accounts, taiKhoan], doctors })
}

// Tên đăng nhập gợi ý từ họ tên, thêm số phía sau nếu bị trùng: "Nguyễn Văn A" -> "bacsi.a", "bacsi.a2"...
export function goiYTenDangNhap(db: ClinicDB, name: string): string {
  const last = boDau(stripTitle(name)).toLowerCase().split(' ').pop() ?? ''
  const base = `bacsi.${last.replace(/[^a-z0-9]/g, '')}`.slice(0, 26)
  let candidate = base
  for (let n = 2; db.accounts.some((a) => a.username.toLowerCase() === candidate); n++) candidate = `${base}${n}`
  return candidate
}

// Khóa / mở khóa. Tài khoản bị khóa không đăng nhập được; bác sĩ bị khóa thì ẩn khỏi trang đặt lịch.
export function khoaMoKhoa(db: ClinicDB, accountId: number): Outcome {
  const admin = needRole(db, 'admin')
  if (typeof admin === 'string') return fail(admin)
  const taiKhoan = findAccount(db, accountId)
  if (!taiKhoan) return fail('Không tìm thấy tài khoản.')
  if (taiKhoan.id === admin.id) return fail('Bạn không thể tự khóa tài khoản của mình.')
  if (taiKhoan.role === 'admin') return fail('Không khóa tài khoản quản trị viên.')

  if (!taiKhoan.locked && taiKhoan.role === 'doctor') {
    const bacSi = doctorOfAccount(db, taiKhoan.id)
    const pending = bacSi
      ? db.appointments.filter((a) => a.doctorId === bacSi.id && (a.status === 'booked' || a.status === 'arrived') && soSanhNgay(a.date, TODAY) >= 0).length
      : 0
    if (pending > 0) return fail(`Bác sĩ này còn ${pending} lịch hẹn chưa khám. Hãy cho khám xong hoặc đổi/hủy các lịch đó trước khi khóa.`)
  }
  return ok({ ...db, accounts: db.accounts.map((a) => (a.id === taiKhoan.id ? { ...a, locked: !a.locked } : a)) })
}

// Xóa hẳn: chỉ khi tài khoản chưa có dữ liệu nào (xem accountUsage). Còn lại chỉ khóa.
export function xoaTaiKhoan(db: ClinicDB, accountId: number): Outcome {
  const admin = needRole(db, 'admin')
  if (typeof admin === 'string') return fail(admin)
  const taiKhoan = findAccount(db, accountId)
  if (!taiKhoan) return fail('Không tìm thấy tài khoản.')
  if (taiKhoan.id === admin.id) return fail('Bạn không thể tự xóa tài khoản của mình.')

  const usage = accountUsage(db, taiKhoan)
  if (!usage.deletable) return fail(usage.reason)

  return ok({
    ...db,
    accounts: db.accounts.filter((a) => a.id !== taiKhoan.id),
    doctors: db.doctors.filter((d) => d.accountId !== taiKhoan.id),
    patients: db.patients.filter((p) => p.accountId !== taiKhoan.id),
    otps: db.otps.filter((o) => o.email !== taiKhoan.email.toLowerCase()),
  })
}

// ---- Bác sĩ (sửa thông tin; thêm bác sĩ mới dùng taoTaiKhoanNhanVien) ----

export interface BacSiInput {
  doctorId: number
  name: string
  specialty: string
  price: number
}

export function capNhatBacSi(db: ClinicDB, input: BacSiInput): Outcome {
  const admin = needRole(db, 'admin')
  if (typeof admin === 'string') return fail(admin)
  const bacSi = db.doctors.find((d) => d.id === input.doctorId)
  if (!bacSi) return fail('Không tìm thấy bác sĩ.')

  const name = stripTitle(input.name)
  if (name.length < 2) return fail('Vui lòng nhập họ tên bác sĩ.')
  if (!specialties.includes(input.specialty)) return fail('Chuyên khoa không hợp lệ.')
  if (!laGiaHopLe(input.price)) return fail('Tiền khám phải là số nguyên từ 0 đến 100.000.000.')

  return ok({
    ...db,
    doctors: db.doctors.map((d) => (d.id === bacSi.id ? { ...d, specialty: input.specialty, price: input.price } : d)),
    accounts: db.accounts.map((a) => (a.id === bacSi.accountId ? { ...a, name } : a)),
  })
}

// ---- Thuốc ----

export interface ThuocInput {
  id?: number // không có = thêm mới
  name: string
  unit: string
  price: number
}

export function luuThuoc(db: ClinicDB, input: ThuocInput): Outcome {
  const admin = needRole(db, 'admin')
  if (typeof admin === 'string') return fail(admin)

  const name = lamSachTen(input.name)
  const unit = lamSachTen(input.unit)
  if (!name) return fail('Vui lòng nhập tên thuốc.')
  if (!unit) return fail('Vui lòng nhập đơn vị tính (viên, hộp, chai...).')
  if (!laGiaHopLe(input.price) || input.price <= 0) return fail('Giá thuốc phải là số nguyên lớn hơn 0.')
  if (db.medicines.some((m) => m.id !== input.id && cungTen(m.name, name))) return fail('Tên thuốc này đã có trong danh mục.')

  if (input.id === undefined) {
    const thuoc: Medicine = { id: nextId(db.medicines), name, unit, price: input.price, active: true }
    return ok({ ...db, medicines: [...db.medicines, thuoc] })
  }
  if (!db.medicines.some((m) => m.id === input.id)) return fail('Không tìm thấy thuốc.')
  return ok({ ...db, medicines: db.medicines.map((m) => (m.id === input.id ? { ...m, name, unit, price: input.price } : m)) })
}

// Ngừng bán / bán lại. Không xóa thuốc vì các đơn cũ vẫn cần hiển thị đúng tên thuốc.
export function batTatThuoc(db: ClinicDB, medicineId: number): Outcome {
  const admin = needRole(db, 'admin')
  if (typeof admin === 'string') return fail(admin)
  if (!db.medicines.some((m) => m.id === medicineId)) return fail('Không tìm thấy thuốc.')
  return ok({ ...db, medicines: db.medicines.map((m) => (m.id === medicineId ? { ...m, active: !m.active } : m)) })
}
