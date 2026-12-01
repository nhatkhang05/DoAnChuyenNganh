import type { AppointmentStatus, PaymentMethod, PrescriptionStatus } from '../types'
import {
  gioGhiNhanSangHHmm,
  hinhThucThanhToanTuApi,
  ngayApiSangGiaoDien,
  ngayGiaoDienSangApi,
  soTienTuApi,
  trangThaiDonTuApi,
  trangThaiLichChiTietTuApi,
} from './chuyen-doi'
import { goiApi } from './client'

// ---- Kiểu dữ liệu dùng cho giao diện bệnh nhân ----

export interface ChuyenKhoa {
  id: number
  name: string
}

export interface BacSiBenhNhan {
  id: number
  fullName: string
  specialtyId: number | null
  specialty: string
  price: number
  title: string | null
  position: string | null
  strengths: string | null
  experienceYears: number | null
  intro: string | null
  hasShift?: boolean
  freeSpots?: number
}

export interface KhungGio {
  time: string
  remaining: number
  full: boolean
  bookable: boolean
}

export interface KhungGioBacSi {
  doctorId: number
  date: string // dd/MM/yyyy
  bookingOpen: boolean
  hasShift: boolean
  slots: KhungGio[]
}

export interface CuaSoDatLich {
  today: string // dd/MM/yyyy
  lastBookableDate: string // dd/MM/yyyy
}

export interface DuLieuDatLich {
  doctorId: number
  date: string // dd/MM/yyyy
  time: string // HH:mm
  reason?: string
}

export interface LichHenBenhNhan {
  id: number
  doctorId: number
  doctorName: string
  specialty: string
  date: string // dd/MM/yyyy
  time: string // HH:mm
  status: AppointmentStatus
  khongDen: boolean
  queueNo: number | null
  walkIn: boolean
  reason: string | null
  cancelReason: string | null
  exam: {
    symptoms: string
    diagnosis: string
    result: string | null
    recheckDate: string | null
  } | null
  prescription: {
    id: number
    status: PrescriptionStatus | null
    totalFee: number
    items: {
      medicineId: number
      name: string
      unit: string
      qty: number
      unitPrice: number
      usage: string
    }[]
  } | null
  invoice: {
    id: number
    status: string
    visitFee: number
    drugFee: number | null
    totalFee: number | null
    method: PaymentMethod | null
    paidAt: string | null
  } | null
}

export interface LichSuKhamBenhNhan {
  id: number
  date: string // dd/MM/yyyy
  time: string // HH:mm
  doctorName: string
  specialty: string
  symptom: string
  diagnosis: string
  recheckDate: string | null // dd/MM/yyyy
  lines: {
    name: string
    unit: string
    qty: number
    usage: string
  }[]
  prescriptionStatus: PrescriptionStatus | null
  visitFee: number
  drugFee: number | null
  total: number | null
  paid: boolean
  method: PaymentMethod | null
  paidAt: string | null
}

// ---- Kiểu dữ liệu thô từ API ----

interface BacSiApi {
  id: number
  fullName: string
  specialtyId: number | null
  specialty: string
  price: number | string
  title: string | null
  position: string | null
  strengths: string | null
  experienceYears: number | null
  intro: string | null
  hasShift?: boolean
  freeSpots?: number
}

interface KhungGioBacSiApi {
  doctorId: number
  date: string
  bookingOpen: boolean
  hasShift: boolean
  slots: KhungGio[]
}

interface CuaSoDatLichApi {
  today: string
  lastBookableDate: string
}

interface LichHenApi {
  id: number
  doctorId: number
  doctorName: string
  specialty: string
  date: string
  time: string
  status: string
  queueNo: number | null
  walkIn: boolean
  reason: string | null
  cancelReason: string | null
  exam: {
    symptoms: string
    diagnosis: string
    result: string | null
    recheckDate: string | null
  } | null
  prescription: {
    id: number
    status: string
    totalFee: number | string
    items: {
      medicineId: number
      name: string
      unit: string
      qty: number | string
      unitPrice: number | string
      usage: string
    }[]
  } | null
  invoice: {
    id: number
    status: string
    visitFee: number | string
    drugFee: number | string | null
    totalFee: number | string | null
    method: string | null
    paidAt: string | null
  } | null
}

interface LichSuKhamApi {
  id: number
  date: string
  time: string
  doctorName: string
  specialty: string
  symptom: string
  diagnosis: string
  recheckDate: string | null
  lines: {
    name: string
    unit: string
    qty: number | string
    usage: string
  }[]
  prescriptionStatus: string | null
  visitFee: number | string
  drugFee: number | string | null
  total: number | string | null
  paid: boolean
  method: string | null
  paidAt: string | null
}

// ---- Các hàm gọi API ----

export function layChuyenKhoa(): Promise<ChuyenKhoa[]> {
  return goiApi<ChuyenKhoa[]>('GET', '/specialties')
}

export async function layDanhSachBacSi(thamSo?: {
  specialtyId?: number
  date?: string
}): Promise<BacSiBenhNhan[]> {
  const qs = new URLSearchParams()
  if (thamSo?.specialtyId) qs.set('specialtyId', String(thamSo.specialtyId))
  if (thamSo?.date) qs.set('date', ngayGiaoDienSangApi(thamSo.date))
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  const ds = await goiApi<BacSiApi[]>('GET', `/doctors${suffix}`)
  return ds.map((bs) => ({
    ...bs,
    price: soTienTuApi(bs.price),
  }))
}

export async function layKhungGioBacSi(doctorId: number, date: string): Promise<KhungGioBacSi> {
  const qs = new URLSearchParams({ date: ngayGiaoDienSangApi(date) })
  const kq = await goiApi<KhungGioBacSiApi>('GET', `/doctors/${doctorId}/slots?${qs.toString()}`)
  return {
    ...kq,
    date: ngayApiSangGiaoDien(kq.date),
  }
}

export async function layCuaSoDatLich(): Promise<CuaSoDatLich> {
  const kq = await goiApi<CuaSoDatLichApi>('GET', '/appointments/window')
  return {
    today: ngayApiSangGiaoDien(kq.today),
    lastBookableDate: ngayApiSangGiaoDien(kq.lastBookableDate),
  }
}

export function datLichApi(duLieu: DuLieuDatLich) {
  return goiApi<{ id: number; doctorId: number; date: string; time: string; status: string; reason: string | null }>(
    'POST',
    '/appointments',
    {
      doctorId: duLieu.doctorId,
      date: ngayGiaoDienSangApi(duLieu.date),
      time: duLieu.time,
      reason: duLieu.reason?.trim() || undefined,
    },
  )
}

export function doiLichApi(id: number, duLieu: DuLieuDatLich) {
  return goiApi<{ id: number; doctorId: number; date: string; time: string; status: string; reason: string | null }>(
    'PATCH',
    `/appointments/${id}`,
    {
      doctorId: duLieu.doctorId,
      date: ngayGiaoDienSangApi(duLieu.date),
      time: duLieu.time,
      reason: duLieu.reason?.trim() || undefined,
    },
  )
}

export function huyLichApi(id: number) {
  return goiApi<{ id: number; status: string; cancelReason: string; message: string }>(
    'POST',
    `/appointments/${id}/cancel`,
  )
}

export async function layLichCuaToi(): Promise<LichHenBenhNhan[]> {
  const ds = await goiApi<LichHenApi[]>('GET', '/appointments/mine')
  return ds.map((lh) => {
    const tt = trangThaiLichChiTietTuApi(lh.status)
    return {
      id: lh.id,
      doctorId: lh.doctorId,
      doctorName: lh.doctorName,
      specialty: lh.specialty,
      date: ngayApiSangGiaoDien(lh.date),
      time: lh.time.slice(0, 5),
      status: tt.status,
      khongDen: tt.khongDen,
      queueNo: lh.queueNo,
      walkIn: lh.walkIn,
      reason: lh.reason,
      cancelReason: lh.cancelReason,
      exam: lh.exam
        ? {
            ...lh.exam,
            recheckDate: lh.exam.recheckDate ? ngayApiSangGiaoDien(lh.exam.recheckDate) : null,
          }
        : null,
      prescription: lh.prescription
        ? {
            id: lh.prescription.id,
            status: trangThaiDonTuApi(lh.prescription.status),
            totalFee: soTienTuApi(lh.prescription.totalFee),
            items: lh.prescription.items.map((it) => ({
              ...it,
              qty: Number(it.qty),
              unitPrice: soTienTuApi(it.unitPrice),
            })),
          }
        : null,
      invoice: lh.invoice
        ? {
            id: lh.invoice.id,
            status: lh.invoice.status,
            visitFee: soTienTuApi(lh.invoice.visitFee),
            drugFee: lh.invoice.drugFee === null ? null : soTienTuApi(lh.invoice.drugFee),
            totalFee: lh.invoice.totalFee === null ? null : soTienTuApi(lh.invoice.totalFee),
            method: hinhThucThanhToanTuApi(lh.invoice.method),
            paidAt: lh.invoice.paidAt ? gioGhiNhanSangHHmm(lh.invoice.paidAt) : null,
          }
        : null,
    }
  })
}

export async function layLichSuKham(): Promise<LichSuKhamBenhNhan[]> {
  const ds = await goiApi<LichSuKhamApi[]>('GET', '/appointments/history')
  return ds.map((ls) => ({
    id: ls.id,
    date: ngayApiSangGiaoDien(ls.date),
    time: ls.time.slice(0, 5),
    doctorName: ls.doctorName,
    specialty: ls.specialty,
    symptom: ls.symptom,
    diagnosis: ls.diagnosis,
    recheckDate: ls.recheckDate ? ngayApiSangGiaoDien(ls.recheckDate) : null,
    lines: ls.lines.map((l) => ({
      ...l,
      qty: Number(l.qty),
    })),
    prescriptionStatus: trangThaiDonTuApi(ls.prescriptionStatus),
    visitFee: soTienTuApi(ls.visitFee),
    drugFee: ls.drugFee === null ? null : soTienTuApi(ls.drugFee),
    total: ls.total === null ? null : soTienTuApi(ls.total),
    paid: ls.paid,
    method: hinhThucThanhToanTuApi(ls.method),
    paidAt: ls.paidAt ? gioGhiNhanSangHHmm(ls.paidAt) : null,
  }))
}

export interface GoiYBacSiCungChuyenKhoa {
  conLich: BacSiBenhNhan[]
  coBacSiCoCaHetCho: boolean
  thongBao: string
}

function cungChuyenKhoa(a: BacSiBenhNhan, b: BacSiBenhNhan): boolean {
  if (a.specialtyId != null && b.specialtyId != null) {
    return a.specialtyId === b.specialtyId
  }
  return a.specialty === b.specialty
}

// Tính gợi ý bác sĩ cùng chuyên khoa còn ca và còn chỗ từ danh sách bác sĩ đã tải theo ngày.
export function goiYBacSiCungChuyenKhoa(
  danhSach: BacSiBenhNhan[],
  bacSiMucTieu: BacSiBenhNhan,
): GoiYBacSiCungChuyenKhoa {
  const cungKhoaKhac = danhSach.filter(
    (d) => d.id !== bacSiMucTieu.id && cungChuyenKhoa(d, bacSiMucTieu),
  )
  const conLich = cungKhoaKhac.filter(
    (d) => d.hasShift !== false && (d.freeSpots ?? 0) > 0,
  )
  const coBacSiCoCaHetCho =
    conLich.length === 0 && cungKhoaKhac.some((d) => d.hasShift !== false)

  const thongBao =
    conLich.length > 0
      ? `Bác sĩ cùng chuyên khoa còn lịch: ${conLich.map((d) => d.fullName).join(', ')}`
      : coBacSiCoCaHetCho
        ? 'Các bác sĩ cùng chuyên khoa ngày này đã hết chỗ, vui lòng chọn ngày khác.'
        : 'Ngày này chưa có lịch khám, vui lòng chọn ngày khác.'

  return { conLich, coBacSiCoCaHetCho, thongBao }
}
