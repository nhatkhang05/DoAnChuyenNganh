import type { AppointmentStatus, Gender, RecheckOption } from '../types'
import {
  gioGhiNhanSangHHmm,
  gioiTinhTuApi,
  ngayApiSangGiaoDien,
  ngayGiaoDienSangApi,
  soTienTuApi,
  trangThaiLichTuApi,
} from './chuyen-doi'
import { goiApi } from './client'

// ---- Kiểu dữ liệu dùng cho giao diện bác sĩ ----

export type TrangThaiHangCho = 'waiting' | 'examining'

export interface HangChoBacSi {
  id: number
  queueNo: number | null
  patient: {
    id: number
    fullName: string
    phone: string
    birthYear: number | null
    gender: Gender | null
  }
  time: string // HH:mm
  arrivedAt: string | null // HH:mm
  priorityTime: string
  waiting: boolean
  status: TrangThaiHangCho
  reason: string | null
  walkIn: boolean
  lastVisit: {
    date: string // dd/MM/yyyy
    doctorName: string
    specialty: string
    diagnosis: string | null
  } | null
}

export interface ThuocBacSi {
  id: number
  name: string
  unit: string
  price: number
}

export interface DuLieuKetThucKham {
  symptom: string
  diagnosis: string
  recheck: RecheckOption
  lines: {
    medicineId: number
    qty: number
    usage?: string | null
  }[]
}

export interface KetQuaKetThucKham {
  appointmentId: number
  recordId: number
  status: AppointmentStatus
  prescriptionId: number | null
  invoiceId: number
  visitFee: number
  recheckDate: string | null // dd/MM/yyyy
}

export interface DaKhamBacSi {
  id: number
  queueNo: number | null
  patient: {
    id: number
    fullName: string
    phone: string
  }
  date: string // dd/MM/yyyy
  time: string // HH:mm
  symptom: string
  diagnosis: string
  recheck: RecheckOption
  recheckDate: string | null // dd/MM/yyyy
  lines: {
    medicineId: number
    name: string
    unit: string
    qty: number
    usage: string | null
  }[]
  canEdit: boolean
}

export interface DuLieuSuaBenhAn {
  symptom: string
  diagnosis: string
  recheck: RecheckOption
}

export interface KetQuaSuaBenhAn {
  appointmentId: number
  symptom: string
  diagnosis: string
  recheck: RecheckOption
  recheckDate: string | null // dd/MM/yyyy
}

export type TrangThaiLichTrongKhung = 'DA_DAT' | 'DA_DEN' | 'DANG_KHAM' | 'DA_KHAM'

export interface BenhNhanTrongKhungBacSi {
  fullName: string
  reason: string | null
  status: TrangThaiLichTrongKhung | string
}

export interface KhungGioLichBacSi {
  time: string // HH:mm
  count: number
  capacity: number
  full: boolean
  patients: BenhNhanTrongKhungBacSi[]
}

export interface CaNghiLichBacSi {
  id: number
  startTime: string // HH:mm
  endTime: string // HH:mm
  reason: string | null
}

export interface LichLamViecBacSi {
  date: string // YYYY-MM-DD
  slots: KhungGioLichBacSi[]
  offShifts: CaNghiLichBacSi[]
}

// ---- Kiểu dữ liệu thô từ API ----

interface HangChoApi {
  id: number
  queueNo: number | null
  patient: {
    id: number
    fullName: string
    phone: string
    birthYear: number | null
    gender: string | null
  }
  time: string
  arrivedAt: string | null
  priorityTime: string
  waiting: boolean
  status?: string
  reason: string | null
  walkIn: boolean
  lastVisit: {
    date: string
    doctorName: string
    specialty: string
    diagnosis: string | null
  } | null
}

interface ThuocApi {
  id: number
  name: string
  unit: string
  price: number | string
}

interface KetQuaKetThucKhamApi {
  appointmentId: number
  recordId: number
  status: string
  prescriptionId: number | null
  invoiceId: number
  visitFee: number | string
  recheckDate: string | null
}

interface DaKhamApi {
  id: number
  queueNo: number | null
  patient: { id: number; fullName: string; phone: string }
  date: string
  time: string
  symptom: string
  diagnosis: string
  recheck: RecheckOption
  recheckDate: string | null
  lines: {
    medicineId: number
    name: string
    unit: string
    qty: number | string
    usage: string | null
  }[]
  canEdit: boolean
}

interface KetQuaSuaBenhAnApi {
  appointmentId: number
  symptom: string
  diagnosis: string
  recheck: RecheckOption
  recheckDate: string | null
}

// ---- Các hàm gọi API bác sĩ ----

export async function layHangChoBacSi(): Promise<HangChoBacSi[]> {
  const ds = await goiApi<HangChoApi[]>('GET', '/doctor/queue')
  return ds.map((q) => ({
    ...q,
    patient: {
      ...q.patient,
      gender: gioiTinhTuApi(q.patient.gender),
    },
    time: gioGhiNhanSangHHmm(q.time),
    arrivedAt: q.arrivedAt ? gioGhiNhanSangHHmm(q.arrivedAt) : null,
    status: q.status === 'examining' ? 'examining' : 'waiting',
    lastVisit: q.lastVisit
      ? {
          ...q.lastVisit,
          date: ngayApiSangGiaoDien(q.lastVisit.date),
        }
      : null,
  }))
}

export async function layThuocBacSi(): Promise<ThuocBacSi[]> {
  const ds = await goiApi<ThuocApi[]>('GET', '/doctor/medicines')
  return ds.map((t) => ({
    ...t,
    price: soTienTuApi(t.price),
  }))
}

export function goiVaoKham(id: number): Promise<{ id: number; status: string }> {
  return goiApi<{ id: number; status: string }>('POST', `/doctor/appointments/${id}/call`)
}

export function boQuaLuot(id: number): Promise<{ id: number; status: string }> {
  return goiApi<{ id: number; status: string }>('POST', `/doctor/appointments/${id}/skip`)
}

export async function ketThucKhamApi(
  id: number,
  duLieu: DuLieuKetThucKham,
): Promise<KetQuaKetThucKham> {
  const kq = await goiApi<KetQuaKetThucKhamApi>('POST', `/doctor/appointments/${id}/finish`, {
    symptom: duLieu.symptom,
    diagnosis: duLieu.diagnosis,
    recheck: duLieu.recheck,
    lines: duLieu.lines,
  })
  return {
    ...kq,
    status: trangThaiLichTuApi(kq.status),
    visitFee: soTienTuApi(kq.visitFee),
    recheckDate: kq.recheckDate ? ngayApiSangGiaoDien(kq.recheckDate) : null,
  }
}

export async function layDanhSachDaKhamBacSi(thamSo?: {
  date?: string // YYYY-MM-DD hoặc dd/MM/yyyy
  q?: string
}): Promise<DaKhamBacSi[]> {
  const qs = new URLSearchParams()
  if (thamSo?.date) qs.set('date', ngayGiaoDienSangApi(thamSo.date))
  if (thamSo?.q?.trim()) qs.set('q', thamSo.q.trim())
  const suffix = qs.toString() ? `?${qs.toString()}` : ''

  const ds = await goiApi<DaKhamApi[]>('GET', `/doctor/done${suffix}`)
  return ds.map((item) => ({
    ...item,
    date: ngayApiSangGiaoDien(item.date),
    time: gioGhiNhanSangHHmm(item.time),
    recheckDate: item.recheckDate ? ngayApiSangGiaoDien(item.recheckDate) : null,
    lines: item.lines.map((l) => ({
      ...l,
      qty: Number(l.qty),
    })),
  }))
}

export async function suaBenhAnApi(id: number, duLieu: DuLieuSuaBenhAn): Promise<KetQuaSuaBenhAn> {
  const kq = await goiApi<KetQuaSuaBenhAnApi>('PATCH', `/doctor/appointments/${id}/record`, {
    symptom: duLieu.symptom,
    diagnosis: duLieu.diagnosis,
    recheck: duLieu.recheck,
  })
  return {
    ...kq,
    recheckDate: kq.recheckDate ? ngayApiSangGiaoDien(kq.recheckDate) : null,
  }
}

export function layLichBacSiApi(date?: string): Promise<LichLamViecBacSi> {
  const qs = new URLSearchParams()
  if (date) qs.set('date', ngayGiaoDienSangApi(date))
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  return goiApi<LichLamViecBacSi>('GET', `/doctor/schedule${suffix}`)
}
