import { BOOKING_DAYS, SLOT_CAPACITY, recheckLabel } from '../../config'
import { congNgay, ngayTaiKham, nhanThu, soSanhNgay } from '../../lib/ngay-thang'
import type {
  Account,
  Appointment,
  ClinicDB,
  Doctor,
  DoctorView,
  Invoice,
  Patient,
  PaymentMethod,
  Prescription,
  PrescriptionStatus,
  Role,
} from '../../types'

export const TODAY = '26/10/2026'

export const slotTimes = [
  '08:00',
  '08:30',
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '13:30',
  '14:00',
  '14:30',
  '15:00',
  '15:30',
]

export function cacNgayDatLich() {
  return Array.from({ length: BOOKING_DAYS }, (_, i) => {
    const ngayKham = congNgay(TODAY, i)
    return { date: ngayKham, dow: nhanThu(ngayKham), day: ngayKham.slice(0, 2) }
  })
}

export const laNgayDatDuoc = (ngayKham: string) => cacNgayDatLich().some((d) => d.date === ngayKham)

export const sessionUser = (db: ClinicDB): Account | null =>
  db.accounts.find((a) => a.id === db.sessionUserId && !a.locked) ?? null

export function needRole(db: ClinicDB, ...roles: Role[]): Account | string {
  const user = sessionUser(db)
  if (!user) return 'Bạn cần đăng nhập để thực hiện thao tác này.'
  if (!roles.includes(user.role)) return 'Tài khoản của bạn không có quyền thực hiện thao tác này.'
  return user
}

export const findAccount = (db: ClinicDB, id: number) => db.accounts.find((a) => a.id === id)
export const findPatient = (db: ClinicDB, id: number) => db.patients.find((p) => p.id === id)
export const findAppointment = (db: ClinicDB, id: number) => db.appointments.find((a) => a.id === id)
export const patientOfAccount = (db: ClinicDB, accountId: number) => db.patients.find((p) => p.accountId === accountId)
export const doctorOfAccount = (db: ClinicDB, accountId: number) => db.doctors.find((d) => d.accountId === accountId)

export function doctorViews(db: ClinicDB): DoctorView[] {
  return db.doctors.map((d) => {
    const acc = findAccount(db, d.accountId)
    return { ...d, name: `BS. ${acc?.name ?? '(chưa rõ)'}`, bookable: !!acc && !acc.locked }
  })
}

export const bookableDoctors = (db: ClinicDB) => doctorViews(db).filter((d) => d.bookable)

const isActive = (a: Appointment) => a.status !== 'cancelled'

export const slotLoad = (db: ClinicDB, doctorId: number, date: string, time: string, ignoreId?: number) =>
  db.appointments.filter((a) => isActive(a) && a.id !== ignoreId && a.doctorId === doctorId && a.date === date && a.time === time).length

export const isSlotFull = (db: ClinicDB, doctorId: number, date: string, time: string, ignoreId?: number) =>
  slotLoad(db, doctorId, date, time, ignoreId) >= SLOT_CAPACITY

export const patientBusyAt = (db: ClinicDB, patientId: number, date: string, time: string, ignoreId?: number) =>
  db.appointments.some((a) => isActive(a) && a.id !== ignoreId && a.patientId === patientId && a.date === date && a.time === time)

export const nextQueueNo = (db: ClinicDB, date: string) =>
  db.appointments.filter((a) => a.date === date).reduce((m, a) => Math.max(m, a.queueNo ?? 0), 0) + 1

export const byDateTime = (a: Appointment, b: Appointment) => soSanhNgay(a.date, b.date) || a.time.localeCompare(b.time)

export const prescriptionOf = (db: ClinicDB, appointmentId: number): Prescription | undefined =>
  db.prescriptions.find((p) => p.appointmentId === appointmentId)

export const invoiceOf = (db: ClinicDB, appointmentId: number): Invoice | undefined =>
  db.invoices.find((i) => i.appointmentId === appointmentId)

export interface VisitRecord {
  key: string
  date: string
  doctorName: string
  specialty: string
  diagnosis: string
  medicines: string[]
  recheckText: string
  note?: string
  visitFee: number
  drugFee: number | null
  paid: boolean
  method: PaymentMethod | null
  rxStatus: PrescriptionStatus | null
}

export function visitHistory(db: ClinicDB, patientId: number): VisitRecord[] {
  const fromPast: VisitRecord[] = db.pastVisits
    .filter((v) => v.patientId === patientId)
    .map((v) => ({
      key: `past-${v.id}`,
      date: v.date,
      doctorName: v.doctorName,
      specialty: v.specialty,
      diagnosis: v.diagnosis,
      medicines: v.medicines,
      recheckText: v.recheckText,
      note: v.note,
      visitFee: v.visitFee,
      drugFee: v.drugFee,
      paid: true,
      method: 'cash',
      rxStatus: v.medicines.length > 0 ? 'delivered' : null,
    }))

  const doctors = doctorViews(db)
  const fromSystem: VisitRecord[] = db.appointments
    .filter((a) => a.patientId === patientId && a.status === 'done')
    .map((a) => {
      const doc = doctors.find((d) => d.id === a.doctorId)
      const rx = prescriptionOf(db, a.id)
      const inv = invoiceOf(db, a.id)
      const rd = ngayTaiKham(a.date, a.recheck)
      return {
        key: `appt-${a.id}`,
        date: a.date,
        doctorName: doc?.name ?? 'Bác sĩ',
        specialty: doc?.specialty ?? '',
        diagnosis: a.diagnosis ?? '',
        medicines: rx
          ? rx.lines.map((l) => {
            const m = db.medicines.find((x) => x.id === l.medicineId)
            return m ? `${m.name} x ${l.qty} ${m.unit}` : ''
          })
          : [],
        recheckText: rd ? `Sau ${recheckLabel(a.recheck)}, ngày ${rd}` : 'Không hẹn',
        visitFee: inv?.visitFee ?? doc?.price ?? 0,
        drugFee: inv ? inv.drugFee : 0,
        paid: inv?.paid ?? false,
        method: inv?.method ?? null,
        rxStatus: rx?.status ?? null,
      }
    })

  return [...fromSystem, ...fromPast].sort((a, b) => soSanhNgay(b.date, a.date))
}

export function accountUsage(db: ClinicDB, acc: Account): { deletable: boolean; reason: string } {
  if (acc.role === 'admin') return { deletable: false, reason: 'Không xóa tài khoản quản trị viên.' }

  if (acc.role === 'patient') {
    const p = patientOfAccount(db, acc.id)
    const n = p ? db.appointments.filter((a) => a.patientId === p.id).length + db.pastVisits.filter((v) => v.patientId === p.id).length : 0
    if (n > 0) return { deletable: false, reason: `Đã có ${n} lượt đặt lịch/khám, chỉ có thể khóa.` }
  }

  if (acc.role === 'doctor') {
    const d = doctorOfAccount(db, acc.id)
    const n = d ? db.appointments.filter((a) => a.doctorId === d.id).length : 0
    if (n > 0) return { deletable: false, reason: `Đã có ${n} lịch hẹn, chỉ có thể khóa.` }
  }

  if (acc.role === 'pharmacist') {
    const n = db.prescriptions.filter((p) => p.pharmacistId === acc.id).length
    if (n > 0) return { deletable: false, reason: `Đã xử lý ${n} đơn thuốc, chỉ có thể khóa.` }
  }

  if (acc.role === 'cashier') {
    const n = db.invoices.filter((i) => i.cashierId === acc.id).length
    if (n > 0) return { deletable: false, reason: `Đã thu ${n} hóa đơn, chỉ có thể khóa.` }
  }

  if (acc.role === 'receptionist' && acc.lastLoginAt) {
    return { deletable: false, reason: 'Đã từng đăng nhập làm việc, chỉ có thể khóa.' }
  }

  return { deletable: true, reason: 'Chưa có dữ liệu nào, có thể xóa.' }
}

export const patientsOfDoctorToday = (db: ClinicDB, doctor: Doctor, date: string) =>
  db.appointments.filter((a) => a.doctorId === doctor.id && a.date === date)

export type { Patient }
