import { goiApi } from './client'

// ---- Kiểu dữ liệu dùng cho chuông thông báo ----

export interface ThongBaoItem {
  id: number
  type: string
  content: string
  read: boolean
  createdAt: string
}

export interface DanhSachThongBao {
  unreadCount: number
  items: ThongBaoItem[]
}

export function layThongBaoApi(): Promise<DanhSachThongBao> {
  return goiApi<DanhSachThongBao>('GET', '/notifications')
}

export function danhDauDaDocApi(id: number): Promise<{ id: number; read: boolean }> {
  return goiApi<{ id: number; read: boolean }>('POST', `/notifications/${id}/read`)
}
