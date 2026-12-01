import { API_URL } from '../env'

const KHOA_TOKEN = 'phong_kham_token'

export const THONG_BAO_HET_PHIEN = 'Phiên đăng nhập đã hết hoặc tài khoản bị khóa.'
export const LOI_MAT_KET_NOI = 'Không kết nối được máy chủ. Vui lòng thử lại.'

export class LoiApi extends Error {
  status: number
  duLieu?: unknown
  constructor(message: string, status: number, duLieu?: unknown) {
    super(message)
    this.status = status
    this.duLieu = duLieu
  }
}

type XuLyHetPhien = (thongBao: string) => void
let xuLyHetPhien: XuLyHetPhien | null = null

// Đăng ký hàm xử lý khi gặp lỗi 401 ở request thường (do PhienProvider gắn vào).
export function dangKyXuLyHetPhien(cb: XuLyHetPhien): () => void {
  xuLyHetPhien = cb
  return () => {
    if (xuLyHetPhien === cb) xuLyHetPhien = null
  }
}

export function layToken(): string | null {
  try {
    return sessionStorage.getItem(KHOA_TOKEN)
  } catch {
    return null
  }
}

export function luuToken(token: string): void {
  try {
    sessionStorage.setItem(KHOA_TOKEN, token)
  } catch {
    // Bỏ qua nếu trình duyệt chặn sessionStorage
  }
}

export function xoaToken(): void {
  try {
    sessionStorage.removeItem(KHOA_TOKEN)
  } catch {
    // Bỏ qua nếu trình duyệt chặn sessionStorage
  }
}

export function layThongBaoLoi(err: unknown): string {
  if (err instanceof Error && err.message) return err.message
  return 'Đã có lỗi xảy ra. Vui lòng thử lại.'
}

function trichThongBao(duLieu: unknown): string {
  if (duLieu && typeof duLieu === 'object' && 'message' in duLieu) {
    const msg = (duLieu as { message?: unknown }).message
    if (Array.isArray(msg)) return msg.map(String).join(' ')
    if (typeof msg === 'string' && msg) return msg
  }
  return 'Đã có lỗi xảy ra. Vui lòng thử lại.'
}

export async function goiApi<T>(phuongThuc: string, duongDan: string, body?: unknown): Promise<T> {
  const path = duongDan.replace(/^\//, '')
  const url = `${API_URL.replace(/\/$/, '')}/${path}`

  const headers: Record<string, string> = {}
  const token = layToken()
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let res: Response
  try {
    res = await fetch(url, {
      method: phuongThuc,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error(LOI_MAT_KET_NOI)
  }

  let duLieu: unknown = null
  try {
    const text = await res.text()
    if (text) duLieu = JSON.parse(text)
  } catch {
    duLieu = null
  }

  if (!res.ok) {
    const laDangNhap = path === 'auth/login' || path.startsWith('auth/login?')
    if (res.status === 401 && !laDangNhap) {
      xoaToken()
      if (xuLyHetPhien) {
        xuLyHetPhien(THONG_BAO_HET_PHIEN)
      } else if (typeof window !== 'undefined' && window.location.pathname !== '/dang-nhap') {
        window.location.assign('/dang-nhap')
      }
      throw new LoiApi(THONG_BAO_HET_PHIEN, 401)
    }
    throw new LoiApi(trichThongBao(duLieu), res.status, duLieu)
  }

  return duLieu as T
}
