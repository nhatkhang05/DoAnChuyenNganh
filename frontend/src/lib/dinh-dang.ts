// Các hàm đổi dữ liệu thành chữ để hiển thị.
import { homNayGiaoDien } from '../api/chuyen-doi'
import type { Gender, Medicine, PrescriptionLine } from '../types'

export const dinhDangTien = (n: number) => n.toLocaleString('vi-VN') + ' đ'

// Chữ cái đầu của tên (lấy từ cuối cùng): "Nguyễn Văn An" -> "A"
export const chuCaiDau = (name: string) => (name.trim().split(' ').pop()?.charAt(0) ?? '?').toUpperCase()

// "26/10/2026" -> "THG 10" và "26"
export const nhanThang = (ngayKham: string) => 'THG ' + Number(ngayKham.split('/')[1])
export const nhanNgay = (ngayKham: string) => ngayKham.split('/')[0]

export const tinhTuoi = (birthYear: number) => Number(homNayGiaoDien().split('/')[2]) - birthYear
export const nhanGioiTinh = (g: Gender | null) => (g === 'male' ? 'Nam' : g === 'female' ? 'Nữ' : '')

// Tổng tiền thuốc của 1 đơn, tính theo giá đã ghi lúc kê đơn
export const tongTienThuoc = (lines: PrescriptionLine[]) => lines.reduce((sum, l) => sum + l.unitPrice * l.qty, 0)

// "Thuốc ho (mẫu) x 1 chai"
export const chuDongThuoc = (l: PrescriptionLine, medicines: Medicine[]) => {
  const thuoc = medicines.find((x) => x.id === l.medicineId)
  return thuoc ? `${thuoc.name} x ${l.qty} ${thuoc.unit}` : ''
}
