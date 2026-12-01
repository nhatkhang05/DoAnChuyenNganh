// Đặc tả luật nghiệp vụ, backend đã làm giống hệt. Giao diện không import file này.
import { tongTienThuoc } from '../../lib/dinh-dang'
import type { ClinicDB } from '../../types'
import { fail, ok, type Outcome } from '../result'
import { TODAY, invoiceOf, needRole } from './tra-cuu'

export function tinhTienThuoc(db: ClinicDB, prescriptionId: number): Outcome {
  const nguoiDung = needRole(db, 'pharmacist')
  if (typeof nguoiDung === 'string') return fail(nguoiDung)

  const donThuoc = db.prescriptions.find((p) => p.id === prescriptionId)
  if (!donThuoc) return fail('Không tìm thấy đơn thuốc.')
  if (donThuoc.status !== 'new') return fail('Đơn thuốc này đã được tính tiền rồi.')
  const hoaDon = invoiceOf(db, donThuoc.appointmentId)
  if (!hoaDon) return fail('Không tìm thấy hóa đơn của đơn thuốc này.')
  if (hoaDon.paid) return fail('Hóa đơn này đã thanh toán.')

  const fee = tongTienThuoc(donThuoc.lines)
  return ok({
    ...db,
    prescriptions: db.prescriptions.map((p) => (p.id === donThuoc.id ? { ...p, status: 'waitingPay' as const, pharmacistId: nguoiDung.id } : p)),
    invoices: db.invoices.map((i) => (i.id === hoaDon.id ? { ...i, drugFee: fee } : i)),
  })
}

export function giaoThuoc(db: ClinicDB, prescriptionId: number): Outcome {
  const nguoiDung = needRole(db, 'pharmacist')
  if (typeof nguoiDung === 'string') return fail(nguoiDung)

  const donThuoc = db.prescriptions.find((p) => p.id === prescriptionId)
  if (!donThuoc) return fail('Không tìm thấy đơn thuốc.')
  if (donThuoc.status === 'delivered') return fail('Đơn thuốc này đã giao rồi.')
  const hoaDon = invoiceOf(db, donThuoc.appointmentId)
  if (donThuoc.status !== 'paid' || !hoaDon?.paid) return fail('Bệnh nhân chưa thanh toán nên chưa giao thuốc được.')

  return ok({
    ...db,
    prescriptions: db.prescriptions.map((p) => (p.id === donThuoc.id ? { ...p, status: 'delivered' as const, pharmacistId: nguoiDung.id, deliveredDate: TODAY } : p)),
  })
}
