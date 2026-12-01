// Đặc tả luật nghiệp vụ, backend đã làm giống hệt. Giao diện không import file này.
// Đăng nhập, đăng ký, mã OTP, quên mật khẩu.
import { OTP_CONFIG, MIN_PASSWORD_LENGTH } from '../../config'
import { TODAY } from './tra-cuu'
import {
  lamSachTen, dinhDangSoDienThoai, laEmailHopLe, laMatKhauHopLe, laSoDienThoaiHopLe, laTenDangNhapHopLe, chuanHoaEmail, chuanHoaTenDangNhap,
} from '../../lib/kiem-tra'
import type { Account, ClinicDB, OtpPurpose, OtpRequest, Patient } from '../../types'
import { fail, nextId, ok, type Outcome } from '../result'

export function dangNhap(db: ClinicDB, identifier: string, password: string): Outcome {
  const q = identifier.trim().toLowerCase()
  if (!q || !password) return fail('Vui lòng nhập tên đăng nhập (hoặc Gmail) và mật khẩu.')
  const acc = db.accounts.find((a) => a.username.toLowerCase() === q || a.email.toLowerCase() === q)
  if (!acc || acc.password !== password) return fail('Sai tên đăng nhập hoặc mật khẩu.')
  if (acc.locked) return fail('Tài khoản này đã bị khóa. Liên hệ quản trị viên.')
  return ok({
    ...db,
    sessionUserId: acc.id,
    accounts: db.accounts.map((a) => (a.id === acc.id ? { ...a, lastLoginAt: TODAY } : a)),
  })
}

export const dangXuat = (db: ClinicDB): Outcome => ok({ ...db, sessionUserId: null })



const makeCode = () => String(Math.floor(Math.random() * 10 ** OTP_CONFIG.length)).padStart(OTP_CONFIG.length, '0')


export function guiOtp(db: ClinicDB, emailInput: string, purpose: OtpPurpose): Outcome<string> {
  const email = chuanHoaEmail(emailInput)
  if (!laEmailHopLe(email)) return fail('Địa chỉ Gmail chưa đúng định dạng.')

  const registered = db.accounts.some((a) => a.email.toLowerCase() === email)
  if (purpose === 'register' && registered) return fail('Gmail này đã được dùng để đăng ký tài khoản.')
  if (purpose === 'reset' && !registered) return fail('Không tìm thấy tài khoản gắn với địa chỉ Gmail này.')

  const now = Date.now()
  const sameKind = (o: OtpRequest) => o.email === email && o.purpose === purpose
  const last = db.otps.filter(sameKind).sort((a, b) => b.createdAt - a.createdAt)[0]
  if (last && now - last.createdAt < OTP_CONFIG.resendMs) {
    const wait = Math.ceil((OTP_CONFIG.resendMs - (now - last.createdAt)) / 1000)
    return fail(`Vui lòng đợi ${wait} giây rồi gửi lại mã.`)
  }

  const code = makeCode()
  const otp: OtpRequest = {
    id: nextId(db.otps), email, purpose, code,
    createdAt: now, expiresAt: now + OTP_CONFIG.validMs, wrongTries: 0, verified: false, used: false,
  }

  const keep = db.otps.filter((o) => !sameKind(o) && o.expiresAt > now)
  return ok({ ...db, otps: [...keep, otp] }, code)
}


function checkCode(db: ClinicDB, emailInput: string, purpose: OtpPurpose, code: string): Outcome<OtpRequest> {
  const email = chuanHoaEmail(emailInput)
  const otp = db.otps
    .filter((o) => o.email === email && o.purpose === purpose && !o.used)
    .sort((a, b) => b.createdAt - a.createdAt)[0]

  if (!otp) return fail('Bạn chưa yêu cầu gửi mã OTP. Hãy bấm gửi mã trước.')
  if (Date.now() > otp.expiresAt) return fail('Mã OTP đã hết hạn. Hãy bấm gửi lại mã.')
  if (otp.wrongTries >= OTP_CONFIG.maxWrongTries) return fail('Bạn đã nhập sai quá nhiều lần. Hãy gửi lại mã mới.')
  if (code.trim().length !== OTP_CONFIG.length) return fail(`Vui lòng nhập đủ ${OTP_CONFIG.length} chữ số OTP.`)

  if (code.trim() !== otp.code) {
    const tries = otp.wrongTries + 1
    const left = OTP_CONFIG.maxWrongTries - tries
    const updated = { ...db, otps: db.otps.map((o) => (o.id === otp.id ? { ...o, wrongTries: tries } : o)) }
    return fail(left > 0 ? `Mã OTP chưa đúng. Bạn còn ${left} lần thử.` : 'Bạn đã nhập sai quá nhiều lần. Hãy gửi lại mã mới.', updated)
  }
  return ok(db, otp)
}


export function xacNhanOtpDangKy(db: ClinicDB, email: string, code: string): Outcome {
  const checked = checkCode(db, email, 'register', code)
  if ('error' in checked) return checked
  return ok({ ...db, otps: db.otps.map((o) => (o.id === checked.value.id ? { ...o, verified: true } : o)) })
}



export interface DangKyInput {
  name: string
  phone: string
  email: string
  username: string
  password: string
  confirm: string
}

export function dangKy(db: ClinicDB, input: DangKyInput): Outcome {
  const name = lamSachTen(input.name)
  const email = chuanHoaEmail(input.email)
  const username = chuanHoaTenDangNhap(input.username)

  if (name.length < 2) return fail('Vui lòng nhập họ và tên bệnh nhân.')
  if (!laSoDienThoaiHopLe(input.phone)) return fail('Số điện thoại phải có 10 chữ số và bắt đầu bằng số 0.')
  if (!laEmailHopLe(email)) return fail('Địa chỉ Gmail chưa đúng định dạng.')
  if (!laTenDangNhapHopLe(username)) return fail('Tên đăng nhập gồm 4-30 ký tự: chữ thường không dấu, số, dấu chấm hoặc gạch dưới.')
  if (!laMatKhauHopLe(input.password)) return fail(`Mật khẩu phải có ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`)
  if (input.password !== input.confirm) return fail('Mật khẩu xác nhận không khớp.')

  if (db.accounts.some((a) => a.username.toLowerCase() === username)) return fail('Tên đăng nhập này đã tồn tại.')
  if (db.accounts.some((a) => a.email.toLowerCase() === email)) return fail('Gmail này đã được dùng để đăng ký tài khoản.')

  const otp = db.otps.find((o) => o.email === email && o.purpose === 'register' && o.verified && !o.used && o.expiresAt > Date.now())
  if (!otp) return fail('Bạn cần xác thực Gmail bằng mã OTP trước khi đăng ký.')

  const taiKhoan: Account = {
    id: nextId(db.accounts), name, username, password: input.password, email, role: 'patient', locked: false, lastLoginAt: TODAY,
  }
  const benhNhan: Patient = {
    id: nextId(db.patients), accountId: taiKhoan.id, name, phone: dinhDangSoDienThoai(input.phone), birthYear: null, gender: null,
  }
  return ok({
    ...db,
    accounts: [...db.accounts, taiKhoan],
    patients: [...db.patients, benhNhan],
    otps: db.otps.map((o) => (o.id === otp.id ? { ...o, used: true } : o)),
    sessionUserId: taiKhoan.id,
  })
}



export function datLaiMatKhau(db: ClinicDB, emailInput: string, code: string, newPassword: string, confirm: string): Outcome {

  if (!laMatKhauHopLe(newPassword)) return fail(`Mật khẩu mới phải có ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`)
  if (newPassword !== confirm) return fail('Mật khẩu mới và xác nhận mật khẩu chưa khớp.')

  const checked = checkCode(db, emailInput, 'reset', code)
  if ('error' in checked) return checked

  const email = chuanHoaEmail(emailInput)
  const acc = db.accounts.find((a) => a.email.toLowerCase() === email)
  if (!acc) return fail('Không tìm thấy tài khoản gắn với địa chỉ Gmail này.')

  return ok({
    ...db,
    accounts: db.accounts.map((a) => (a.id === acc.id ? { ...a, password: newPassword } : a)),
    otps: db.otps.map((o) => (o.id === checked.value.id ? { ...o, used: true } : o)),
  })
}
