// Đặc tả luật nghiệp vụ, backend đã làm giống hệt. Giao diện không import file này.
import { soSanhNgay, gioHienTai } from '../../lib/ngay-thang'
import { lamSachTen, dinhDangSoDienThoai, laNamSinhHopLe, laSoDienThoaiHopLe, cungSoDienThoai, cungTen } from '../../lib/kiem-tra'
import type { Appointment, ClinicDB, Gender, Patient } from '../../types'
import { fail, nextId, ok, type Outcome } from '../result'
import { TODAY, doctorViews, findAppointment, findPatient, needRole, nextQueueNo } from './tra-cuu'

export function xacNhanDaDen(db: ClinicDB, appointmentId: number): Outcome<number> {
  const nguoiDung = needRole(db, 'receptionist')
  if (typeof nguoiDung === 'string') return fail(nguoiDung)

  const lichHen = findAppointment(db, appointmentId)
  if (!lichHen) return fail('Không tìm thấy lịch hẹn.')
  if (lichHen.status !== 'booked') return fail('Chỉ xác nhận đến được cho lịch đang ở trạng thái "Đã đặt".')
  const diff = soSanhNgay(lichHen.date, TODAY)
  if (diff > 0) return fail('Lịch hẹn này chưa đến ngày khám.')
  if (diff < 0) return fail('Lịch hẹn này đã qua ngày khám.')
  const bacSi = doctorViews(db).find((d) => d.id === lichHen.doctorId)
  if (!bacSi?.bookable) return fail('Bác sĩ của lịch hẹn này hiện không nhận khám. Hãy đổi bác sĩ trước.')

  const queueNo = nextQueueNo(db, TODAY)
  return ok({ ...db, appointments: db.appointments.map((a) => (a.id === lichHen.id ? { ...a, status: 'arrived' as const, queueNo } : a)) }, queueNo)
}

export interface VangLaiInput {
  patientId?: number
  name: string
  phone: string
  birthYear: number | null
  gender: Gender | null
  doctorId: number
  reason: string
}

export function dangKyVangLai(db: ClinicDB, input: VangLaiInput): Outcome<number> {
  const nguoiDung = needRole(db, 'receptionist')
  if (typeof nguoiDung === 'string') return fail(nguoiDung)

  const bacSi = doctorViews(db).find((d) => d.id === input.doctorId)
  if (!bacSi) return fail('Vui lòng chọn bác sĩ khám.')
  if (!bacSi.bookable) return fail('Bác sĩ này hiện không nhận khám. Vui lòng chọn bác sĩ khác.')
  if (input.reason.trim().length > 255) return fail('Lý do khám quá dài (tối đa 255 ký tự).')

  let benhNhan: Patient | undefined
  let patients = db.patients
  if (input.patientId !== undefined) {
    benhNhan = findPatient(db, input.patientId)
    if (!benhNhan) return fail('Không tìm thấy hồ sơ bệnh nhân.')
  } else {
    const name = lamSachTen(input.name)
    if (name.length < 2) return fail('Vui lòng nhập họ và tên bệnh nhân.')
    if (!laSoDienThoaiHopLe(input.phone)) return fail('Số điện thoại phải có 10 chữ số và bắt đầu bằng số 0.')
    if (input.birthYear !== null && !laNamSinhHopLe(input.birthYear)) return fail('Năm sinh chưa hợp lệ.')

    benhNhan = db.patients.find((p) => cungTen(p.name, name) && cungSoDienThoai(p.phone, input.phone))
    if (!benhNhan) {
      benhNhan = { id: nextId(db.patients), accountId: null, name, phone: dinhDangSoDienThoai(input.phone), birthYear: input.birthYear, gender: input.gender }
      patients = [...db.patients, benhNhan]
    }
  }

  const today = db.appointments.filter((a) => a.patientId === benhNhan!.id && a.date === TODAY)
  const waiting = today.find((a) => a.status === 'arrived')
  if (waiting) return fail(`${benhNhan.name} đã được cấp số #${waiting.queueNo} và đang chờ khám.`)

  const queueNo = nextQueueNo(db, TODAY)
  const booked = today.find((a) => a.status === 'booked')
  const lyDoKham = input.reason.trim() || undefined

  if (booked) {
    const appointments = db.appointments.map((a) =>
      a.id === booked.id ? { ...a, status: 'arrived' as const, queueNo, doctorId: bacSi.id, reason: lyDoKham ?? a.reason } : a,
    )
    return ok({ ...db, patients, appointments }, queueNo)
  }

  const lichHen: Appointment = {
    id: nextId(db.appointments), patientId: benhNhan.id, doctorId: bacSi.id, date: TODAY, time: gioHienTai(),
    status: 'arrived', queueNo, walkIn: true, reason: lyDoKham, recheck: 'none',
  }
  return ok({ ...db, patients, appointments: [...db.appointments, lichHen] }, queueNo)
}

export interface BenhNhanInput {
  name: string
  phone: string
  birthYear: number | null
  gender: Gender | null
}

export function capNhatBenhNhan(db: ClinicDB, patientId: number, input: BenhNhanInput): Outcome {
  const nguoiDung = needRole(db, 'receptionist')
  if (typeof nguoiDung === 'string') return fail(nguoiDung)
  const benhNhan = findPatient(db, patientId)
  if (!benhNhan) return fail('Không tìm thấy hồ sơ bệnh nhân.')

  const name = lamSachTen(input.name)
  if (name.length < 2) return fail('Vui lòng nhập họ và tên bệnh nhân.')
  if (!laSoDienThoaiHopLe(input.phone)) return fail('Số điện thoại phải có 10 chữ số và bắt đầu bằng số 0.')
  if (input.birthYear !== null && !laNamSinhHopLe(input.birthYear)) return fail('Năm sinh chưa hợp lệ.')
  if (db.patients.some((p) => p.id !== benhNhan.id && cungTen(p.name, name) && cungSoDienThoai(p.phone, input.phone))) {
    return fail('Đã có hồ sơ khác trùng cả họ tên và số điện thoại.')
  }

  return ok({
    ...db,
    patients: db.patients.map((p) =>
      p.id === benhNhan.id ? { ...p, name, phone: dinhDangSoDienThoai(input.phone), birthYear: input.birthYear, gender: input.gender } : p,
    ),
    accounts: db.accounts.map((a) => (a.id === benhNhan.accountId ? { ...a, name } : a)),
  })
}

export function capNhatLuotKham(db: ClinicDB, appointmentId: number, doctorId: number, reason: string): Outcome {
  const nguoiDung = needRole(db, 'receptionist')
  if (typeof nguoiDung === 'string') return fail(nguoiDung)
  const lichHen = findAppointment(db, appointmentId)
  if (!lichHen) return fail('Không tìm thấy lịch hẹn.')
  if (lichHen.date !== TODAY || (lichHen.status !== 'booked' && lichHen.status !== 'arrived')) return fail('Chỉ sửa được lịch hôm nay chưa khám xong.')
  const bacSi = doctorViews(db).find((d) => d.id === doctorId)
  if (!bacSi?.bookable) return fail('Bác sĩ này hiện không nhận khám.')
  if (reason.trim().length > 255) return fail('Lý do khám quá dài (tối đa 255 ký tự).')

  return ok({ ...db, appointments: db.appointments.map((a) => (a.id === lichHen.id ? { ...a, doctorId, reason: reason.trim() || undefined } : a)) })
}
