import { Navigate, Outlet } from 'react-router-dom'
import { useSession } from '../phien/useSession'
import { trangChuTheoVaiTro } from '../lib/vai-tro'
import type { Role } from '../types'

// Chặn vào trang nếu chưa đăng nhập hoặc sai vai trò (giống Guards bên NestJS sau này).
export default function YeuCauVaiTro({ role }: { role: Role }) {
  const { user, dangTai } = useSession()
  if (dangTai) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page text-sm text-muted">
        Đang kiểm tra phiên đăng nhập...
      </div>
    )
  }
  if (!user) return <Navigate to="/dang-nhap" replace />
  if (user.role !== role) return <Navigate to={trangChuTheoVaiTro(user.role)} replace />
  return <Outlet />
}
