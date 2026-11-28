import type { Role } from '../types'

// Trang chủ của từng vai trò sau khi đăng nhập
export const trangChuTheoVaiTro = (role: Role) =>
  ({ patient: '/benh-nhan', receptionist: '/le-tan', doctor: '/bac-si', pharmacist: '/duoc-si', cashier: '/thu-ngan', admin: '/quan-tri' })[role]
