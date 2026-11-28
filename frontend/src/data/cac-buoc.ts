import type { PrescriptionStatus } from '../types'

export const cacBuocDonThuoc = ['Mới kê', 'Chờ thanh toán', 'Đã thanh toán', 'Đã giao']
export const viTriBuoc: Record<PrescriptionStatus, number> = { new: 0, waitingPay: 1, paid: 2, delivered: 3 }
