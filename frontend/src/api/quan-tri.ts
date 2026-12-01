import type { Role } from '../types'
import { ngayApiSangGiaoDien, soTienTuApi, vaiTroSangApi, vaiTroTuApi } from './chuyen-doi'
import { goiApi } from './client'

// ---- Kiểu dữ liệu dùng cho giao diện quản trị ----

export interface HoSoBacSiQuanTri {
  id: number
  specialtyId: number | null
  specialty: string
  price: number
  title: string | null
  position: string | null
  strengths: string | null
  experienceYears: number | null
  intro: string | null
}

export interface TaiKhoanQuanTri {
  id: number
  fullName: string
  username: string
  email: string
  role: Role
  locked: boolean
  lastLoginAt: string | null
  canDelete: boolean
  deleteReason: string
  doctor: HoSoBacSiQuanTri | null
}

export interface DuLieuTaoTaiKhoan {
  fullName: string
  username: string
  email: string
  role: Role
  specialty?: string
  price?: number
  title?: string
  position?: string
  strengths?: string
  experienceYears?: number
  intro?: string
}

export interface DuLieuCapNhatBacSi {
  fullName?: string
  specialty?: string
  price?: number
  title?: string | null
  position?: string | null
  strengths?: string | null
  experienceYears?: number | null
  intro?: string | null
}

export interface ThuocQuanTri {
  id: number
  name: string
  unit: string
  price: number
  active: boolean
}

export type KhoangThongKe = 'today' | 'week' | 'month'

export interface ThongKeQuanTri {
  range: KhoangThongKe
  from: string // dd/MM/yyyy
  to: string // dd/MM/yyyy
  revenue: number
  cards: {
    booked: number
    done: number
    delivered: number
  }
  bars: { label: string; value: number }[]
  status: {
    done: number
    waiting: number
    booked: number
    cancelled: number
    noShow: number
  }
  byDoctor: {
    doctorId: number
    doctorName: string
    visits: number
    revenue: number
  }[]
}

// ---- Kiểu dữ liệu thô từ API ----

interface HoSoBacSiApi {
  id: number
  specialtyId: number | null
  specialty: string
  price: number | string
  title: string | null
  position: string | null
  strengths: string | null
  experienceYears: number | null
  intro: string | null
}

interface TaiKhoanApi {
  id: number
  fullName: string
  username: string
  email: string
  role: string
  locked: boolean
  lastLoginAt: string | null
  canDelete: boolean
  deleteReason: string
  doctor: HoSoBacSiApi | null
}

interface ThuocQuanTriApi {
  id: number
  name: string
  unit: string
  price: number | string
  active: boolean
}

interface ThongKeApi {
  range: KhoangThongKe
  from: string
  to: string
  revenue: number | string
  cards: {
    booked: number
    done: number
    delivered: number
  }
  bars: { label: string; value: number | string }[]
  status: {
    done: number
    waiting: number
    booked: number
    cancelled: number
    noShow: number
  }
  byDoctor: {
    doctorId: number
    doctorName: string
    visits: number
    revenue: number | string
  }[]
}

function chuyenTaiKhoan(tk: TaiKhoanApi): TaiKhoanQuanTri {
  return {
    ...tk,
    role: vaiTroTuApi(tk.role),
    doctor: tk.doctor
      ? {
          ...tk.doctor,
          price: soTienTuApi(tk.doctor.price),
        }
      : null,
  }
}

function chuyenThuoc(t: ThuocQuanTriApi): ThuocQuanTri {
  return {
    ...t,
    price: soTienTuApi(t.price),
  }
}

// ---- Tài khoản nhân viên & bác sĩ ----

export async function layTaiKhoanApi(thamSo?: { role?: Role; q?: string }): Promise<TaiKhoanQuanTri[]> {
  const qs = new URLSearchParams()
  if (thamSo?.role) qs.set('role', vaiTroSangApi(thamSo.role))
  if (thamSo?.q?.trim()) qs.set('q', thamSo.q.trim())
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  const ds = await goiApi<TaiKhoanApi[]>('GET', `/admin/accounts${suffix}`)
  return ds.map(chuyenTaiKhoan)
}

export async function goiYTenDangNhapApi(name: string): Promise<string> {
  const qs = new URLSearchParams({ name })
  const kq = await goiApi<{ username: string }>('GET', `/admin/accounts/suggest-username?${qs.toString()}`)
  return kq.username
}

export async function taoTaiKhoanApi(duLieu: DuLieuTaoTaiKhoan): Promise<TaiKhoanQuanTri> {
  const body: Record<string, unknown> = {
    fullName: duLieu.fullName,
    username: duLieu.username,
    email: duLieu.email,
    role: vaiTroSangApi(duLieu.role),
  }
  if (duLieu.role === 'doctor') {
    body.specialty = duLieu.specialty
    if (duLieu.price !== undefined) body.price = duLieu.price
    if (duLieu.title?.trim()) body.title = duLieu.title.trim()
    if (duLieu.position?.trim()) body.position = duLieu.position.trim()
    if (duLieu.strengths?.trim()) body.strengths = duLieu.strengths.trim()
    if (duLieu.experienceYears !== undefined) body.experienceYears = duLieu.experienceYears
    if (duLieu.intro?.trim()) body.intro = duLieu.intro.trim()
  }
  const kq = await goiApi<TaiKhoanApi>('POST', '/admin/accounts', body)
  return chuyenTaiKhoan(kq)
}

export function khoaMoKhoaTaiKhoanApi(id: number) {
  return goiApi<{ id: number; locked: boolean }>('POST', `/admin/accounts/${id}/lock`)
}

export function xoaTaiKhoanApi(id: number) {
  return goiApi<{ id: number; deleted: boolean }>('DELETE', `/admin/accounts/${id}`)
}

export async function capNhatBacSiApi(id: number, duLieu: DuLieuCapNhatBacSi) {
  const kq = await goiApi<{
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
  }>('PATCH', `/admin/doctors/${id}`, duLieu)
  return {
    ...kq,
    price: soTienTuApi(kq.price),
  }
}

// ---- Danh mục thuốc ----

export async function layThuocQuanTriApi(): Promise<ThuocQuanTri[]> {
  const ds = await goiApi<ThuocQuanTriApi[]>('GET', '/admin/medicines')
  return ds.map(chuyenThuoc)
}

export async function taoThuocApi(duLieu: { name: string; unit: string; price: number }): Promise<ThuocQuanTri> {
  const kq = await goiApi<ThuocQuanTriApi>('POST', '/admin/medicines', duLieu)
  return chuyenThuoc(kq)
}

export async function suaThuocApi(
  id: number,
  duLieu: { name: string; unit: string; price: number },
): Promise<ThuocQuanTri> {
  const kq = await goiApi<ThuocQuanTriApi>('PATCH', `/admin/medicines/${id}`, duLieu)
  return chuyenThuoc(kq)
}

export function batTatThuocApi(id: number) {
  return goiApi<{ id: number; active: boolean }>('POST', `/admin/medicines/${id}/toggle`)
}

// ---- Thống kê ----

export async function layThongKeApi(range: KhoangThongKe): Promise<ThongKeQuanTri> {
  const kq = await goiApi<ThongKeApi>('GET', `/admin/stats?range=${range}`)
  return {
    ...kq,
    from: ngayApiSangGiaoDien(kq.from),
    to: ngayApiSangGiaoDien(kq.to),
    revenue: soTienTuApi(kq.revenue),
    bars: kq.bars.map((b) => ({
      label: b.label,
      value: soTienTuApi(b.value),
    })),
    byDoctor: kq.byDoctor.map((d) => ({
      ...d,
      revenue: soTienTuApi(d.revenue),
    })),
  }
}

// ---- Lịch làm việc (xếp ca) ----

export type TrangThaiCaLamViec = 'LAM' | 'NGHI'

export interface CaLamViecQuanTri {
  id: number
  doctorId: number
  doctorName: string
  specialty: string
  date: string // YYYY-MM-DD
  startTime: string // HH:mm
  endTime: string // HH:mm
  slotMinutes: number
  status: TrangThaiCaLamViec
  offReason: string | null
  bookedCount: number
}

export interface DuLieuTaoCaLamViec {
  doctorId: number
  date: string // YYYY-MM-DD
  startTime: string // HH:mm
  endTime: string // HH:mm
  slotMinutes: number
}

export interface DuLieuSaoChepTuan {
  fromMonday: string // YYYY-MM-DD
  toMonday: string // YYYY-MM-DD
}

export interface KetQuaBaoNghiCa {
  cancelledCount: number
  patientsWithoutAccount: { fullName: string; phone: string }[]
}

export async function layLichLamViecApi(thamSo?: {
  from?: string
  to?: string
  doctorId?: number
}): Promise<CaLamViecQuanTri[]> {
  const qs = new URLSearchParams()
  if (thamSo?.from) qs.set('from', thamSo.from)
  if (thamSo?.to) qs.set('to', thamSo.to)
  if (thamSo?.doctorId !== undefined) qs.set('doctorId', String(thamSo.doctorId))
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  return goiApi<CaLamViecQuanTri[]>('GET', `/admin/schedules${suffix}`)
}

export function taoCaLamViecApi(duLieu: DuLieuTaoCaLamViec): Promise<CaLamViecQuanTri> {
  return goiApi<CaLamViecQuanTri>('POST', '/admin/schedules', duLieu)
}

export function saoChepTuanApi(duLieu: DuLieuSaoChepTuan): Promise<{ createdCount: number }> {
  return goiApi<{ createdCount: number }>('POST', '/admin/schedules/copy-week', duLieu)
}

export function baoNghiCaApi(id: number, reason: string): Promise<KetQuaBaoNghiCa> {
  return goiApi<KetQuaBaoNghiCa>('POST', `/admin/schedules/${id}/off`, { reason })
}

export function xoaCaLamViecApi(id: number): Promise<{ message: string }> {
  return goiApi<{ message: string }>('DELETE', `/admin/schedules/${id}`)
}
