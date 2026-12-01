// Đặc tả luật nghiệp vụ, backend đã làm giống hệt. Giao diện không import file này.
// Bệnh nhân đặt lịch, đổi lịch, hủy lịch.
import { SLOT_CAPACITY } from '../../config'
import { soSanhNgay } from '../../lib/ngay-thang'
import type { Appointment, ClinicDB } from '../../types'
import { fail, nextId, ok, type Outcome } from '../result'
import { TODAY, doctorViews, findAppointment, isSlotFull, laNgayDatDuoc, needRole, patientBusyAt, patientOfAccount, slotTimes } from './tra-cuu'

export interface DatLichInput {
  doctorId: number
  date: string
  time: string
  reason: string
}

function checkSlot(db: ClinicDB, patientId: number, input: DatLichInput, ignoreId?: number): string | null {
  const bacSi = doctorViews(db).find((d) => d.id === input.doctorId)
  if (!bacSi) return 'Không tìm thấy bác sĩ này.'
  if (!bacSi.bookable) return 'Bác sĩ này hiện không nhận lịch. Vui lòng chọn bác sĩ khác.'
  if (!laNgayDatDuoc(input.date)) return 'Chỉ đặt được lịch trong 7 ngày tới, tính từ hôm nay.'
  if (!slotTimes.includes(input.time)) return 'Khung giờ không hợp lệ. Vui lòng chọn lại giờ khám.'
  if (isSlotFull(db, input.doctorId, input.date, input.time, ignoreId)) return `Khung giờ này đã đủ ${SLOT_CAPACITY} người đặt. Vui lòng chọn giờ khác.`
  if (patientBusyAt(db, patientId, input.date, input.time, ignoreId)) return 'Bạn đã có một lịch khám khác vào đúng ngày giờ này.'
  if (input.reason.trim().length > 255) return 'Lý do khám quá dài (tối đa 255 ký tự).'
  return null
}

export function datLich(db: ClinicDB, input: DatLichInput): Outcome {
  const nguoiDung = needRole(db, 'patient')
  if (typeof nguoiDung === 'string') return fail(nguoiDung)
  const benhNhan = patientOfAccount(db, nguoiDung.id)
  if (!benhNhan) return fail('Không tìm thấy hồ sơ bệnh nhân của tài khoản này.')

  const error = checkSlot(db, benhNhan.id, input)
  if (error) return fail(error)

  const lichHen: Appointment = {
    id: nextId(db.appointments),
    patientId: benhNhan.id,
    doctorId: input.doctorId,
    date: input.date,
    time: input.time,
    status: 'booked',
    queueNo: null,
    walkIn: false,
    reason: input.reason.trim() || undefined,
    recheck: 'none',
  }
  return ok({ ...db, appointments: [...db.appointments, lichHen] })
}

export function doiLich(db: ClinicDB, appointmentId: number, input: DatLichInput): Outcome {
  const nguoiDung = needRole(db, 'patient')
  if (typeof nguoiDung === 'string') return fail(nguoiDung)
  const benhNhan = patientOfAccount(db, nguoiDung.id)
  const lichHen = findAppointment(db, appointmentId)
  if (!benhNhan || !lichHen || lichHen.patientId !== benhNhan.id) return fail('Không tìm thấy lịch hẹn của bạn.')
  if (lichHen.status !== 'booked') return fail('Chỉ đổi được lịch đang ở trạng thái "Đã đặt".')

  const unchanged = lichHen.doctorId === input.doctorId && lichHen.date === input.date && lichHen.time === input.time
  if (unchanged) return fail('Bạn chưa chọn ngày giờ hoặc bác sĩ khác so với lịch cũ.')

  const error = checkSlot(db, benhNhan.id, input, lichHen.id)
  if (error) return fail(error)

  return ok({
    ...db,
    appointments: db.appointments.map((a) =>
      a.id === lichHen.id ? { ...a, doctorId: input.doctorId, date: input.date, time: input.time, reason: input.reason.trim() || undefined } : a,
    ),
  })
}

export function huyLich(db: ClinicDB, appointmentId: number): Outcome {
  const nguoiDung = needRole(db, 'patient')
  if (typeof nguoiDung === 'string') return fail(nguoiDung)
  const benhNhan = patientOfAccount(db, nguoiDung.id)
  const lichHen = findAppointment(db, appointmentId)
  if (!benhNhan || !lichHen || lichHen.patientId !== benhNhan.id) return fail('Không tìm thấy lịch hẹn của bạn.')
  if (lichHen.status !== 'booked') return fail('Chỉ hủy được lịch đang ở trạng thái "Đã đặt". Lịch đã đến khám hoặc đã khám xong thì không hủy được.')
  if (soSanhNgay(lichHen.date, TODAY) < 0) return fail('Lịch hẹn này đã qua ngày, không thể hủy.')

  return ok({ ...db, appointments: db.appointments.map((a) => (a.id === lichHen.id ? { ...a, status: 'cancelled' as const } : a)) })
}
