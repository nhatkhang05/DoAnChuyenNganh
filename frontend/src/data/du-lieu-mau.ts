// Dữ liệu mẫu để chạy giao diện khi chưa có backend. Khi có backend thì dữ liệu này nằm trong MySQL.
import { TODAY } from '../config'
import type { ClinicDB } from '../types'

export function taoDuLieuMau(): ClinicDB {
  return {
    accounts: [
      { id: 1, name: 'Nguyễn Văn An', username: 'benhnhan', password: '123456', email: 'nguyenvanan@gmail.com', role: 'patient', locked: false, lastLoginAt: '25/10/2026' },
      { id: 2, name: 'Lê Thị Lan', username: 'letan', password: '123456', email: 'letan@phongkham.vn', role: 'receptionist', locked: false, lastLoginAt: '25/10/2026' },
      { id: 3, name: 'Nguyễn Minh Anh', username: 'bacsi', password: '123456', email: 'bacsi@phongkham.vn', role: 'doctor', locked: false, lastLoginAt: '25/10/2026' },
      { id: 4, name: 'Hoàng Thị Hoa', username: 'duocsi', password: '123456', email: 'duocsi@phongkham.vn', role: 'pharmacist', locked: false, lastLoginAt: '25/10/2026' },
      { id: 5, name: 'Phan Thị Phương', username: 'thungan', password: '123456', email: 'thungan@phongkham.vn', role: 'cashier', locked: false, lastLoginAt: '25/10/2026' },
      { id: 6, name: 'Quản trị viên', username: 'admin', password: '123456', email: 'admin@phongkham.vn', role: 'admin', locked: false, lastLoginAt: '25/10/2026' },
      // Tài khoản đã khóa, chưa từng đăng nhập, chưa có dữ liệu -> quản trị viên xóa được
      { id: 7, name: 'Trần Văn Dũng', username: 'dung.tran', password: '123456', email: 'dung.tran@phongkham.vn', role: 'receptionist', locked: true, lastLoginAt: null },
      // Các bác sĩ còn lại (mỗi bác sĩ một tài khoản)
      { id: 8, name: 'Trần Quốc Bảo', username: 'bacsi.nhi', password: '123456', email: 'bacsi.nhi@phongkham.vn', role: 'doctor', locked: false, lastLoginAt: '25/10/2026' },
      { id: 9, name: 'Lê Thu Hà', username: 'bacsi.tmh', password: '123456', email: 'bacsi.tmh@phongkham.vn', role: 'doctor', locked: false, lastLoginAt: '25/10/2026' },
      { id: 10, name: 'Phạm Đức Long', username: 'bacsi.dalieu', password: '123456', email: 'bacsi.dalieu@phongkham.vn', role: 'doctor', locked: false, lastLoginAt: '25/10/2026' },
      { id: 11, name: 'Đặng Hữu Phúc', username: 'bacsi.ngoai', password: '123456', email: 'bacsi.ngoai@phongkham.vn', role: 'doctor', locked: false, lastLoginAt: '25/10/2026' },
    ],

    patients: [
      { id: 1, accountId: 1, name: 'Nguyễn Văn An', phone: '0901 234 567', birthYear: 2001, gender: 'male' },
      { id: 2, accountId: null, name: 'Trần Thị Bích', phone: '0903 111 222', birthYear: 1992, gender: 'female' },
      { id: 3, accountId: null, name: 'Lê Hoàng Nam', phone: '0912 345 678', birthYear: 1985, gender: 'male' },
      { id: 4, accountId: null, name: 'Phạm Thu Trang', phone: '0987 654 321', birthYear: 1997, gender: 'female' },
      { id: 5, accountId: null, name: 'Võ Minh Khôi', phone: '0933 222 444', birthYear: 1974, gender: 'male' },
      // Bé Hân là con của chị Trang nên dùng chung số điện thoại (2 hồ sơ khác nhau, cùng số)
      { id: 6, accountId: null, name: 'Bé Phạm Gia Hân', phone: '0987 654 321', birthYear: 2019, gender: 'female' },
      { id: 7, accountId: null, name: 'Đỗ Quang Huy', phone: '0944 555 666', birthYear: 1997, gender: 'male' },
    ],

    doctors: [
      { id: 1, accountId: 3, specialty: 'Nội tổng quát', price: 50000 },
      { id: 2, accountId: 8, specialty: 'Nhi', price: 50000 },
      { id: 3, accountId: 9, specialty: 'Tai mũi họng', price: 60000 },
      { id: 4, accountId: 10, specialty: 'Da liễu', price: 60000 },
      { id: 5, accountId: 11, specialty: 'Ngoại', price: 70000 },
    ],

    medicines: [
      { id: 1, name: 'Thuốc ho (mẫu)', unit: 'chai', price: 45000, active: true },
      { id: 2, name: 'Thuốc ngậm họng (mẫu)', unit: 'vỉ', price: 18000, active: true },
      { id: 3, name: 'Paracetamol (mẫu)', unit: 'hộp', price: 12000, active: true },
      { id: 4, name: 'Vitamin C (mẫu)', unit: 'tuýp', price: 30000, active: true },
      { id: 5, name: 'Nước muối (mẫu)', unit: 'chai', price: 10000, active: true },
    ],

    appointments: [
      { id: 1, patientId: 2, doctorId: 1, date: TODAY, time: '08:30', status: 'arrived', queueNo: 1, walkIn: false, reason: 'Đau họng, ho khan 3 ngày', recheck: 'none' },
      { id: 2, patientId: 1, doctorId: 1, date: TODAY, time: '09:00', status: 'booked', queueNo: null, walkIn: false, reason: 'Đau đầu, ngủ ít', recheck: 'none' },
      { id: 3, patientId: 3, doctorId: 3, date: TODAY, time: '09:30', status: 'booked', queueNo: null, walkIn: false, recheck: 'none' },
      { id: 4, patientId: 4, doctorId: 2, date: TODAY, time: '10:00', status: 'booked', queueNo: null, walkIn: false, recheck: 'none' },
      { id: 5, patientId: 5, doctorId: 4, date: TODAY, time: '10:30', status: 'booked', queueNo: null, walkIn: false, recheck: 'none' },
      { id: 6, patientId: 6, doctorId: 2, date: TODAY, time: '08:00', status: 'arrived', queueNo: 2, walkIn: false, reason: 'Sốt nhẹ, ho 2 ngày', recheck: 'none' },
      { id: 7, patientId: 7, doctorId: 5, date: TODAY, time: '09:00', status: 'arrived', queueNo: 3, walkIn: false, reason: 'Đau bụng dưới bên phải', recheck: 'none' },
    ],

    prescriptions: [],
    invoices: [],

    pastVisits: [
      {
        id: 1,
        patientId: 1,
        date: '12/09/2026',
        doctorName: 'BS. Nguyễn Minh Anh',
        specialty: 'Nội tổng quát',
        diagnosis: 'Viêm họng cấp',
        medicines: ['Thuốc ho (mẫu) x 1 chai', 'Thuốc ngậm họng (mẫu) x 2 vỉ'],
        recheckText: 'Sau 2 tuần, ngày 26/09/2026',
        note: 'Uống đủ liều, giữ ấm cổ họng',
        visitFee: 50000,
        drugFee: 81000,
      },
    ],

    otps: [],
    sessionUserId: null,
  }
}
