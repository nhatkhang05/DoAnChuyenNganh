// Đặc tả luật nghiệp vụ, backend đã làm giống hệt. Giao diện không import file này.
// Thu ngân: ghi nhận thanh toán.
import { paymentMethods } from '../../config'
import type { ClinicDB, PaymentMethod } from '../../types'
import { fail, ok, type Outcome } from '../result'
import { TODAY, needRole, prescriptionOf } from './tra-cuu'

export function thanhToanHoaDon(db: ClinicDB, invoiceId: number, method: PaymentMethod): Outcome {
  const nguoiDung = needRole(db, 'cashier')
  if (typeof nguoiDung === 'string') return fail(nguoiDung)

  const hoaDon = db.invoices.find((i) => i.id === invoiceId)
  if (!hoaDon) return fail('Không tìm thấy hóa đơn.')
  if (hoaDon.paid) return fail('Hóa đơn này đã thanh toán rồi.')
  if (hoaDon.drugFee === null) return fail('Dược sĩ chưa tính tiền thuốc nên chưa thu tiền được.')

  const chosen = paymentMethods.find((m) => m.key === method)
  if (!chosen?.enabled) return fail('Hình thức thanh toán này chưa được hỗ trợ. Hiện chỉ thu tiền mặt.')

  const donThuoc = prescriptionOf(db, hoaDon.appointmentId)
  return ok({
    ...db,
    invoices: db.invoices.map((i) => (i.id === hoaDon.id ? { ...i, paid: true, method, paidDate: TODAY, cashierId: nguoiDung.id } : i)),
    prescriptions: db.prescriptions.map((p) => (donThuoc && p.id === donThuoc.id && p.status === 'waitingPay' ? { ...p, status: 'paid' as const } : p)),
  })
}
