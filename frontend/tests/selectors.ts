// Các hàm tra cứu và hằng TODAY dùng riêng cho bộ test rules.test.ts.
import { recheckLabel } from '../src/config'
import { ngayTaiKham, soSanhNgay } from '../src/lib/ngay-thang'
import type {
  Account,
  ClinicDB,
  DoctorView,
  Invoice,
  PaymentMethod,
  Prescription,
  PrescriptionStatus,
} from '../src/types'

export const TODAY = '26/10/2026'

export const findAccount = (db: ClinicDB, id: number) => db.accounts.find((a) => a.id === id)
export const patientOfAccount = (db: ClinicDB, accountId: number) => db.patients.find((p) => p.accountId === accountId)
export const doctorOfAccount = (db: ClinicDB, accountId: number) => db.doctors.find((d) => d.accountId === accountId)

export function doctorViews(db: ClinicDB): DoctorView[] {
  return db.doctors.map((d) => {
    const acc = findAccount(db, d.accountId)
    return { ...d, name: `BS. ${acc?.name ?? '(chưa rõ)'}`, bookable: !!acc && !acc.locked }
  })
}

export const nextQueueNo = (db: ClinicDB, date: string) =>
  db.appointments.filter((a) => a.date === date).reduce((m, a) => Math.max(m, a.queueNo ?? 0), 0) + 1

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
