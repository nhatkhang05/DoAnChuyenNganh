import { createContext } from 'react'
import type { NguoiDungPhien } from '../api/chuyen-doi'

export interface PhienStore {
  user: NguoiDungPhien | null
  dangTai: boolean
  thongBaoHetPhien: string
  xoaThongBaoHetPhien: () => void
  login: (identifier: string, password: string) => Promise<void>
  datPhien: (token: string, user: NguoiDungPhien) => void
  logout: () => void
}

export const PhienContext = createContext<PhienStore | null>(null)
