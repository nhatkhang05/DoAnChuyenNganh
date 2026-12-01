import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { nguoiDungTuApi, type NguoiDungPhien } from '../api/chuyen-doi'
import { dangKyXuLyHetPhien, layToken, luuToken, xoaToken } from '../api/client'
import { dangNhapApi, layThongTinMeApi } from '../api/xac-thuc'
import { PhienContext, type PhienStore } from './phien-context'

export function PhienProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<NguoiDungPhien | null>(null)
  const [dangTai, setDangTai] = useState<boolean>(() => Boolean(layToken()))
  const [thongBaoHetPhien, setThongBaoHetPhien] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    return dangKyXuLyHetPhien((thongBao) => {
      setUser(null)
      if (window.location.pathname !== '/dang-nhap') {
        setThongBaoHetPhien(thongBao)
        navigate('/dang-nhap', { replace: true })
      }
    })
  }, [navigate])

  useEffect(() => {
    let huy = false
    const token = layToken()
    if (!token) {
      Promise.resolve().then(() => {
        if (!huy) setDangTai(false)
      })
      return () => {
        huy = true
      }
    }
    layThongTinMeApi()
      .then((apiUser) => {
        if (!huy) setUser(nguoiDungTuApi(apiUser))
      })
      .catch(() => {
        if (!huy) {
          xoaToken()
          setUser(null)
        }
      })
      .finally(() => {
        if (!huy) setDangTai(false)
      })
    return () => {
      huy = true
    }
  }, [])

  const login = useCallback(async (identifier: string, password: string) => {
    const kq = await dangNhapApi(identifier, password)
    luuToken(kq.token)
    setUser(nguoiDungTuApi(kq.user))
    setThongBaoHetPhien('')
  }, [])

  const datPhien = useCallback((token: string, nguoiDung: NguoiDungPhien) => {
    luuToken(token)
    setUser(nguoiDung)
    setThongBaoHetPhien('')
  }, [])

  const logout = useCallback(() => {
    xoaToken()
    setUser(null)
    setThongBaoHetPhien('')
  }, [])

  const xoaThongBaoHetPhien = useCallback(() => {
    setThongBaoHetPhien('')
  }, [])

  const value = useMemo<PhienStore>(
    () => ({
      user,
      dangTai,
      thongBaoHetPhien,
      xoaThongBaoHetPhien,
      login,
      datPhien,
      logout,
    }),
    [user, dangTai, thongBaoHetPhien, xoaThongBaoHetPhien, login, datPhien, logout],
  )

  return <PhienContext.Provider value={value}>{children}</PhienContext.Provider>
}
