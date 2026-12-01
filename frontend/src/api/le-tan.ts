import type { AppointmentStatus, Gender } from '../types'
import {
  gioGhiNhanSangHHmm,
  gioiTinhSangApi,
  gioiTinhTuApi,
  ngayApiSangGiaoDien,
  ngayGiaoDienSangApi,
  trangThaiLichChiTietTuApi,
  trangThaiLichTuApi,
} from './chuyen-doi'
import { goiApi, LoiApi } from './client'

// ---- Kiểu dữ liệu dùng cho giao diện lễ tân ----

export interface LichHomNayLeTan {
  id: number
  doctorId: number
  doctorName: string
  specialty: string
  patient: {
    id: number
    fullName: string
    phone: string
  }
  time: string // HH:mm
  arrivedAt: string | null // HH:mm theo giờ Việt Nam
  queueNo: number | null
  status: AppointmentStatus
  dangKham: boolean
  khongDen: boolean
  walkIn: boolean
  reason: string | null
  priorityTime: string | null
}

export interface KetQuaXacNhanDen {
  id: number
  queueNo: number
  status: AppointmentStatus
  time: string
  arrivedAt: string
  priorityTime: string
}

export interface KetQuaDoiLichTre {
  id: number
  doctorId: number
  time: string
  queueNo: number
  status: AppointmentStatus
  priorityTime: string
}

export interface KetQuaBaoKhongDen {
  id: number
  status: AppointmentStatus
  khongDen: boolean
}

export interface KetQuaCapSoMoi {
  id: number
  queueNo: number
  arrivedAt: string
  priorityTime: string
}

export interface KetQuaHoanTacDen {
  id: number
  status: AppointmentStatus
  queueNo: null
  arrivedAt: null
}

export interface KetQuaHuyLuot {
  id: number
  status: AppointmentStatus
  queueNo: number | null
}

export interface GoiYBacSiTre {
  doctorId: number
  fullName: string
  freeSpots: number
}

export interface DuLieuVangLai {
  fullName: string
  phone: string
  birthYear?: number | null
  gender?: Gender | null
  doctorId: number
  reason?: string | null
}

export interface KetQuaVangLai {
  id: number
  patientId: number
  queueNo: number
  time: string
  status: AppointmentStatus
  priorityTime: string
}

export interface BenhNhanLeTan {
  id: number
  fullName: string
  phone: string
  birthYear: number | null
  gender: Gender | null
  hasAccount: boolean
}

export interface DuLieuSuaBenhNhan {
  fullName?: string
  phone?: string
  birthYear?: number | null
  gender?: Gender | null
}

export interface DuLieuSuaLichLeTan {
  doctorId?: number
  reason?: string | null
}

export interface KetQuaSuaLichLeTan {
  id: number
  doctorId: number
  time: string
  queueNo: number | null
  status: AppointmentStatus
  reason: string | null
  priorityTime: string | null
}

export interface LichHuyDoBacSiNghi {
  appointmentId: number
  date: string // dd/MM/yyyy
  time: string // HH:mm
  doctorId: number
  doctorName: string
  specialty: string
  patient: {
    id: number
    fullName: string
    phone: string
  }
  hasAccount: boolean
  walkIn: boolean
  queueNo: number | null
  reason: string | null
  suggestions: { doctorId: number; fullName: string }[]
}

// ---- Kiểu dữ liệu thô từ API ----

interface LichHomNayApi {
  id: number
  doctorId: number
  doctorName: string
  specialty: string
  patient: { id: number; fullName: string; phone: string }
  time: string
  arrivedAt: string | null
  queueNo: number | null
  status: string
  walkIn: boolean
  reason: string | null
  priorityTime: string | null
}

interface KetQuaXacNhanDenApi {
  id: number
  queueNo: number
  status: string
  time: string
  arrivedAt: string
  priorityTime: string
}

interface KetQuaDoiLichTreApi {
  id: number
  doctorId: number
  time: string
  queueNo: number
  status: string
  priorityTime: string
}

interface KetQuaCapSoMoiApi {
  id: number
  queueNo: number
  arrivedAt: string
  priorityTime: string
}

interface KetQuaVangLaiApi {
  id: number
  patientId: number
  queueNo: number
  time: string
  status: string
  priorityTime: string
}

interface BenhNhanApi {
  id: number
  fullName: string
  phone: string
  birthYear: number | null
  gender: string | null
  hasAccount: boolean
}

interface KetQuaSuaLichApi {
  id: number
  doctorId: number
  time: string
  queueNo: number | null
  status: string
  reason: string | null
  priorityTime: string | null
}

interface LichHuyDoBacSiNghiApi {
  appointmentId: number
  date: string
  time: string
  doctorId: number
  doctorName: string
  specialty: string
  patient: { id: number; fullName: string; phone: string }
  hasAccount: boolean
  walkIn: boolean
  queueNo: number | null
  reason: string | null
  suggestions: { doctorId: number; fullName: string }[]
}

// ---- Các hàm gọi API lễ tân ----

export async function layLichHomNay(doctorId?: number): Promise<LichHomNayLeTan[]> {
  const suffix = doctorId ? `?doctorId=${doctorId}` : ''
  const ds = await goiApi<LichHomNayApi[]>('GET', `/reception/today${suffix}`)
  return ds.map((lh) => {
    const tt = trangThaiLichChiTietTuApi(lh.status)
    return {
      ...lh,
      time: gioGhiNhanSangHHmm(lh.time),
      arrivedAt: lh.arrivedAt ? gioGhiNhanSangHHmm(lh.arrivedAt) : null,
      status: tt.status,
      dangKham: lh.status === 'DANG_KHAM',
      khongDen: tt.khongDen,
    }
  })
}

export async function xacNhanDenApi(id: number): Promise<KetQuaXacNhanDen> {
  const kq = await goiApi<KetQuaXacNhanDenApi>('POST', `/reception/appointments/${id}/arrive`)
  return {
    ...kq,
    status: trangThaiLichTuApi(kq.status),
    time: gioGhiNhanSangHHmm(kq.time),
    arrivedAt: gioGhiNhanSangHHmm(kq.arrivedAt),
  }
}

export async function doiLichTreApi(id: number): Promise<KetQuaDoiLichTre> {
  const kq = await goiApi<KetQuaDoiLichTreApi>('POST', `/reception/appointments/${id}/move-late`)
  return {
    ...kq,
    time: gioGhiNhanSangHHmm(kq.time),
    status: trangThaiLichTuApi(kq.status),
  }
}

export async function baoKhongDenApi(id: number): Promise<KetQuaBaoKhongDen> {
  const kq = await goiApi<{ id: number; status: string }>('POST', `/reception/appointments/${id}/no-show`)
  const tt = trangThaiLichChiTietTuApi(kq.status)
  return {
    id: kq.id,
    status: tt.status,
    khongDen: tt.khongDen,
  }
}

export async function capSoMoiApi(id: number): Promise<KetQuaCapSoMoi> {
  const kq = await goiApi<KetQuaCapSoMoiApi>('POST', `/reception/appointments/${id}/reissue-number`)
  return {
    ...kq,
    arrivedAt: gioGhiNhanSangHHmm(kq.arrivedAt),
  }
}

export async function hoanTacDenApi(id: number): Promise<KetQuaHoanTacDen> {
  const kq = await goiApi<{ id: number; status: string; queueNo: null; arrivedAt: null }>(
    'POST',
    `/reception/appointments/${id}/undo-arrival`,
  )
  return {
    ...kq,
    status: trangThaiLichTuApi(kq.status),
  }
}

export async function huyLuotApi(id: number): Promise<KetQuaHuyLuot> {
  const kq = await goiApi<{ id: number; status: string; queueNo: number | null }>(
    'POST',
    `/reception/appointments/${id}/cancel-visit`,
  )
  return {
    ...kq,
    status: trangThaiLichTuApi(kq.status),
  }
}

export function laLoiDenTre(err: unknown): boolean {
  if (!(err instanceof LoiApi) || !err.duLieu || typeof err.duLieu !== 'object') return false
  return (err.duLieu as { code?: unknown }).code === 'DEN_TRE'
}

export function trichGoiYHetCho(err: unknown): GoiYBacSiTre[] | null {
  if (!(err instanceof LoiApi) || err.status !== 409 || !err.duLieu || typeof err.duLieu !== 'object') {
    return null
  }
  const options = (err.duLieu as { options?: unknown }).options
  if (!options || typeof options !== 'object' || !('suggestions' in options)) return null
  const raw = (options as { suggestions?: unknown }).suggestions
  if (!Array.isArray(raw)) return null
  return raw
    .filter((item): item is GoiYBacSiTre => (
      typeof item === 'object' &&
      item !== null &&
      typeof (item as { doctorId?: unknown }).doctorId === 'number' &&
      typeof (item as { fullName?: unknown }).fullName === 'string' &&
      typeof (item as { freeSpots?: unknown }).freeSpots === 'number'
    ))
}

export async function dangKyVangLaiApi(duLieu: DuLieuVangLai): Promise<KetQuaVangLai> {
  const kq = await goiApi<KetQuaVangLaiApi>('POST', '/reception/walk-ins', {
    fullName: duLieu.fullName,
    phone: duLieu.phone,
    birthYear: duLieu.birthYear ?? null,
    gender: gioiTinhSangApi(duLieu.gender),
    doctorId: duLieu.doctorId,
    reason: duLieu.reason?.trim() || null,
  })
  return {
    ...kq,
    time: gioGhiNhanSangHHmm(kq.time),
    status: trangThaiLichTuApi(kq.status),
  }
}

export async function timBenhNhanApi(q: string): Promise<BenhNhanLeTan[]> {
  const qs = new URLSearchParams({ q })
  const ds = await goiApi<BenhNhanApi[]>('GET', `/reception/patients?${qs.toString()}`)
  return ds.map((bn) => ({
    ...bn,
    gender: gioiTinhTuApi(bn.gender),
  }))
}

export async function suaBenhNhanApi(id: number, duLieu: DuLieuSuaBenhNhan): Promise<BenhNhanLeTan> {
  const body: Record<string, unknown> = {}
  if (duLieu.fullName !== undefined) body.fullName = duLieu.fullName
  if (duLieu.phone !== undefined) body.phone = duLieu.phone
  if (duLieu.birthYear !== undefined) body.birthYear = duLieu.birthYear
  if (duLieu.gender !== undefined) body.gender = gioiTinhSangApi(duLieu.gender)

  const bn = await goiApi<BenhNhanApi>('PATCH', `/reception/patients/${id}`, body)
  return {
    ...bn,
    gender: gioiTinhTuApi(bn.gender),
  }
}

export async function suaLichKhamApi(id: number, duLieu: DuLieuSuaLichLeTan): Promise<KetQuaSuaLichLeTan> {
  const body: Record<string, unknown> = {}
  if (duLieu.doctorId !== undefined) body.doctorId = duLieu.doctorId
  if (duLieu.reason !== undefined) body.reason = duLieu.reason?.trim() || null

  const kq = await goiApi<KetQuaSuaLichApi>('PATCH', `/reception/appointments/${id}`, body)
  return {
    ...kq,
    time: gioGhiNhanSangHHmm(kq.time),
    status: trangThaiLichTuApi(kq.status),
  }
}

export async function layDanhSachHuyDoBacSiNghiApi(thamSo?: {
  from?: string
  to?: string
}): Promise<LichHuyDoBacSiNghi[]> {
  const qs = new URLSearchParams()
  if (thamSo?.from) qs.set('from', ngayGiaoDienSangApi(thamSo.from))
  if (thamSo?.to) qs.set('to', ngayGiaoDienSangApi(thamSo.to))
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  const ds = await goiApi<LichHuyDoBacSiNghiApi[]>('GET', `/reception/leave-cancellations${suffix}`)
  return ds.map((item) => ({
    ...item,
    date: ngayApiSangGiaoDien(item.date),
    time: gioGhiNhanSangHHmm(item.time),
  }))
}
