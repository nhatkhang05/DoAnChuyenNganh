import type { PaymentMethod, PrescriptionStatus } from '../types'
import {
  gioGhiNhanSangHHmm,
  hinhThucThanhToanTuApi,
  ngayApiSangGiaoDien,
  soTienTuApi,
  trangThaiDonTuApi,
} from './chuyen-doi'
import { goiApi } from './client'

// ---- Kiểu dữ liệu dùng cho giao diện thu ngân ----

export interface HoaDonThuNgan {
  id: number
  appointmentId: number | null
  date: string // dd/MM/yyyy
  queueNo: number | null
  patient: {
    id: number | null
    fullName: string
    phone: string
  }
  doctorName: string
  visitFee: number
  drugFee: number | null
  total: number | null
  hasPrescription: boolean
  prescriptionStatus: PrescriptionStatus | null
  paid: boolean
  method: PaymentMethod | null
  paidAt: string | null
  canPay: boolean
}

// ---- Kiểu dữ liệu thô từ API ----

interface HoaDonApi {
  id: number
  appointmentId: number | null
  date: string | null
  queueNo: number | null
  patient: {
    id: number | null
    fullName: string
    phone: string
  }
  doctorName: string
  visitFee: number | string
  drugFee: number | string | null
  total: number | string | null
  hasPrescription: boolean
  prescriptionStatus: string | null
  paid: boolean
  method: string | null
  paidAt: string | null
  canPay: boolean
}

// ---- Các hàm gọi API thu ngân ----

export async function layHoaDonApi(status: 'pending' | 'paid'): Promise<HoaDonThuNgan[]> {
  const ds = await goiApi<HoaDonApi[]>('GET', `/cashier/invoices?status=${status}`)
  return ds.map((hd) => ({
    ...hd,
    date: hd.date ? ngayApiSangGiaoDien(hd.date) : '',
    visitFee: soTienTuApi(hd.visitFee),
    drugFee: hd.drugFee === null ? null : soTienTuApi(hd.drugFee),
    total: hd.total === null ? null : soTienTuApi(hd.total),
    prescriptionStatus: trangThaiDonTuApi(hd.prescriptionStatus),
    method: hinhThucThanhToanTuApi(hd.method),
    paidAt: hd.paidAt ? gioGhiNhanSangHHmm(hd.paidAt) : null,
  }))
}

export async function thuTienHoaDonApi(id: number, method: PaymentMethod = 'cash') {
  const kq = await goiApi<{
    id: number
    paid: boolean
    method: string
    total: number | string
    paidAt: string
    hasPrescription: boolean
  }>('POST', `/cashier/invoices/${id}/pay`, { method })
  return {
    ...kq,
    method: hinhThucThanhToanTuApi(kq.method) ?? 'cash',
    total: soTienTuApi(kq.total),
    paidAt: gioGhiNhanSangHHmm(kq.paidAt),
  }
}
