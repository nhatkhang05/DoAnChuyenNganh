import { Navigate, Outlet } from 'react-router-dom'
import { useClinic } from '../store/useClinic'
import { trangChuTheoVaiTro } from '../lib/vai-tro'
import type { Role } from '../types'

// Chặn vào trang nếu chưa đăng nhập hoặc sai vai trò (giống Guards bên NestJS sau này).
export default function YeuCauVaiTro({ role }: { role: Role }) {
  const { nguoiDung: user } = useClinic()
  if (!user) return <Navigate to="/dang-nhap" replace />
  if (user.role !== role) return <Navigate to={trangChuTheoVaiTro(user.role)} replace />
  return <Outlet />
}
