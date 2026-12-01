// Đặc tả luật nghiệp vụ, backend đã làm giống hệt. Giao diện không import file này.
import type { Appointment, ClinicDB, Doctor, Invoice, Prescription, PrescriptionLine, RecheckOption } from '../../types'
import { fail, nextId, ok, type Outcome } from '../result'
import { TODAY, doctorOfAccount, findAppointment, invoiceOf, needRole } from './tra-cuu'

const MAX_TEXT = 2000
const MAX_QTY = 99

export interface KhamInput {
  appointmentId: number
  symptom: string
  diagnosis: string
  lines: { medicineId: number; qty: number }[]
  recheck: RecheckOption
}

function checkRecord(symptom: string, diagnosis: string): string | null {
  if (!symptom.trim()) return 'Vui lòng nhập triệu chứng.'
  if (!diagnosis.trim()) return 'Vui lòng nhập chẩn đoán / kết quả khám.'
  if (symptom.length > MAX_TEXT || diagnosis.length > MAX_TEXT) return `Nội dung quá dài (tối đa ${MAX_TEXT} ký tự mỗi ô).`
  return null
}

type Own = { error: string } | { error?: undefined; doctor: Doctor; appt: Appointment }

function ownAppointment(db: ClinicDB, appointmentId: number): Own {
  const nguoiDung = needRole(db, 'doctor')
  if (typeof nguoiDung === 'string') return { error: nguoiDung }
  const bacSi = doctorOfAccount(db, nguoiDung.id)
  if (!bacSi) return { error: 'Tài khoản này chưa được gắn với hồ sơ bác sĩ.' }
  const lichHen = findAppointment(db, appointmentId)
  if (!lichHen || lichHen.doctorId !== bacSi.id) return { error: 'Không tìm thấy bệnh nhân này trong danh sách khám của bạn.' }
  return { doctor: bacSi, appt: lichHen }
}

export function ketThucKham(db: ClinicDB, input: KhamInput): Outcome {
  const own = ownAppointment(db, input.appointmentId)
  if (own.error !== undefined) return fail(own.error)
  const { doctor, appt } = own

  if (appt.status !== 'arrived') return fail('Chỉ kết thúc khám được cho bệnh nhân đang chờ khám.')
  if (invoiceOf(db, appt.id)) return fail('Lượt khám này đã có hóa đơn.')
  const textError = checkRecord(input.symptom, input.diagnosis)
  if (textError) return fail(textError)

  const seen = new Set<number>()
  const lines: PrescriptionLine[] = []
  for (const l of input.lines) {
    const thuoc = db.medicines.find((m) => m.id === l.medicineId)
    if (!thuoc) return fail('Có thuốc không còn trong danh mục.')
    if (!thuoc.active) return fail(`Thuốc "${thuoc.name}" đã ngừng bán, không kê được.`)
    if (!Number.isInteger(l.qty) || l.qty < 1 || l.qty > MAX_QTY) return fail(`Số lượng thuốc "${thuoc.name}" phải từ 1 đến ${MAX_QTY}.`)
    if (seen.has(thuoc.id)) return fail(`Thuốc "${thuoc.name}" bị kê 2 lần. Hãy gộp thành 1 dòng.`)
    seen.add(thuoc.id)
    lines.push({ medicineId: thuoc.id, qty: l.qty, unitPrice: thuoc.price })
  }

  const done: Appointment = { ...appt, status: 'done', symptom: input.symptom.trim(), diagnosis: input.diagnosis.trim(), recheck: input.recheck }
  const donThuoc: Prescription | null = lines.length
    ? { id: nextId(db.prescriptions), appointmentId: appt.id, lines, status: 'new', pharmacistId: null, deliveredDate: null }
    : null
  const hoaDon: Invoice = {
    id: nextId(db.invoices), appointmentId: appt.id, visitFee: doctor.price,
    drugFee: donThuoc ? null : 0, paid: false, method: null, paidDate: null, cashierId: null,
  }

  return ok({
    ...db,
    appointments: db.appointments.map((a) => (a.id === appt.id ? done : a)),
    prescriptions: donThuoc ? [...db.prescriptions, donThuoc] : db.prescriptions,
    invoices: [...db.invoices, hoaDon],
  })
}

export interface SuaBenhAnInput {
  appointmentId: number
  symptom: string
  diagnosis: string
  recheck: RecheckOption
}

export function suaBenhAn(db: ClinicDB, input: SuaBenhAnInput): Outcome {
  const own = ownAppointment(db, input.appointmentId)
  if (own.error !== undefined) return fail(own.error)
  const { appt } = own

  if (appt.status !== 'done') return fail('Chỉ sửa được bệnh án của bệnh nhân đã khám xong.')
  if (appt.date !== TODAY) return fail('Chỉ sửa được bệnh án trong ngày khám.')
  const textError = checkRecord(input.symptom, input.diagnosis)
  if (textError) return fail(textError)

  return ok({
    ...db,
    appointments: db.appointments.map((a) =>
      a.id === appt.id ? { ...a, symptom: input.symptom.trim(), diagnosis: input.diagnosis.trim(), recheck: input.recheck } : a,
    ),
  })
}
