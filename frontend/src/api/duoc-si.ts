import type { PrescriptionStatus } from '../types'
import { ngayApiSangGiaoDien, soTienTuApi, trangThaiDonTuApi } from './chuyen-doi'
import { goiApi } from './client'

// ---- Kiểu dữ liệu dùng cho giao diện dược sĩ ----

export interface DongDonThuocDuocSi {
  medicineId: number
  name: string
  unit: string
  qty: number
  usage: string | null
  unitPrice: number
  amount: number
}

export interface DonThuocDuocSi {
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
  specialty: string
  status: PrescriptionStatus
  lines: DongDonThuocDuocSi[]
  drugFee: number | null
  visitFee: number
  total: number | null
  paid: boolean
}

// ---- Kiểu dữ liệu thô từ API ----

interface DonThuocApi {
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
  specialty: string
  status: string
  lines: {
    medicineId: number
    name: string
    unit: string
    qty: number | string
    usage: string | null
    unitPrice: number | string
    amount: number | string
  }[]
  drugFee: number | string | null
  visitFee: number | string
  total: number | string | null
  paid: boolean
}

// ---- Các hàm gọi API dược sĩ ----

export async function layDonThuocApi(status: 'pending' | 'delivered'): Promise<DonThuocDuocSi[]> {
  const ds = await goiApi<DonThuocApi[]>('GET', `/pharmacy/prescriptions?status=${status}`)
  return ds.map((don) => ({
    ...don,
    date: don.date ? ngayApiSangGiaoDien(don.date) : '',
    status: trangThaiDonTuApi(don.status) ?? 'new',
    lines: don.lines.map((ct) => ({
      ...ct,
      qty: Number(ct.qty),
      unitPrice: soTienTuApi(ct.unitPrice),
      amount: soTienTuApi(ct.amount),
    })),
    drugFee: don.drugFee === null ? null : soTienTuApi(don.drugFee),
    visitFee: soTienTuApi(don.visitFee),
    total: don.total === null ? null : soTienTuApi(don.total),
  }))
}

export async function tinhTienThuocApi(id: number) {
  const kq = await goiApi<{
    id: number
    status: string
    drugFee: number | string
    visitFee: number | string
    total: number | string
  }>('POST', `/pharmacy/prescriptions/${id}/compute`)
  return {
    id: kq.id,
    status: trangThaiDonTuApi(kq.status) ?? 'waitingPay',
    drugFee: soTienTuApi(kq.drugFee),
    visitFee: soTienTuApi(kq.visitFee),
    total: soTienTuApi(kq.total),
  }
}

export function giaoThuocApi(id: number) {
  return goiApi<{ id: number; status: string; deliveredAt: string }>(
    'POST',
    `/pharmacy/prescriptions/${id}/deliver`,
  )
}
