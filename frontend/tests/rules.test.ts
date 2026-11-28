// Kiểm tra các luật nghiệp vụ của phòng khám (không cần mở giao diện).
// Chạy: npm run test:rules
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { OTP_CONFIG, TODAY } from '../src/config'
import { taoDuLieuMau } from '../src/data/du-lieu-mau'
import { congNgay } from '../src/lib/ngay-thang'
import * as quanTri from '../src/store/domain/quan-tri'
import * as dangNhapDomain from '../src/store/domain/dang-nhap'
import * as thanhToanDomain from '../src/store/domain/thanh-toan'
import * as datLichDomain from '../src/store/domain/dat-lich'
import * as khamBenhDomain from '../src/store/domain/kham-benh'
import * as duocSiDomain from '../src/store/domain/duoc-si'
import * as leTanDomain from '../src/store/domain/le-tan'
import type { Outcome } from '../src/store/result'
import { accountUsage, doctorViews, findAccount, invoiceOf, nextQueueNo, prescriptionOf, visitHistory } from '../src/store/selectors'
import type { ClinicDB } from '../src/types'

// ---- Hàm hỗ trợ ----
const fresh = (): ClinicDB => taoDuLieuMau()
const must = <T>(o: Outcome<T>): { db: ClinicDB; value: T } => {
  assert.ok(!('error' in o), 'error' in o ? `Lẽ ra thành công nhưng lỗi: ${o.error}` : '')
  return o as { db: ClinicDB; value: T }
}
const mustFail = (o: Outcome<unknown>, part: string) => {
  assert.ok('error' in o, 'Lẽ ra phải báo lỗi')
  assert.match(o.error, new RegExp(part), `Câu lỗi "${o.error}" không chứa "${part}"`)
}
const as = (db: ClinicDB, username: string): ClinicDB => must(dangNhapDomain.dangNhap(db, username, '123456')).db

const slot = (days = 0, time = '10:00') => ({ date: congNgay(TODAY, days), time })

// ---- Đăng nhập, OTP, đăng ký ----

test('đăng nhập: sai mật khẩu, tài khoản khóa, đăng nhập đúng', () => {
  mustFail(dangNhapDomain.dangNhap(fresh(), 'benhnhan', 'sai'), 'Sai tên đăng nhập')
  mustFail(dangNhapDomain.dangNhap(fresh(), 'dung.tran', '123456'), 'bị khóa')
  const db = as(fresh(), 'benhnhan')
  assert.equal(db.sessionUserId, 1)
  assert.equal(findAccount(db, 1)?.lastLoginAt, TODAY)
  assert.equal(must(dangNhapDomain.dangNhap(fresh(), 'nguyenvanan@gmail.com', '123456')).db.sessionUserId, 1) // đăng nhập bằng Gmail
})

test('OTP: đăng ký cần xác thực Gmail, sai 5 lần thì hủy mã, gửi lại phải chờ', () => {
  let db = fresh()
  const mail = 'moi@gmail.com'
  const input = { name: 'Nguyễn Văn Mới', phone: '0911222333', email: mail, username: 'moi.nguyen', password: 'abcdef', confirm: 'abcdef' }
  mustFail(dangNhapDomain.dangKy(db, input), 'xác thực Gmail') // chưa xác thực OTP
  mustFail(dangNhapDomain.guiOtp(db, 'nguyenvanan@gmail.com', 'register'), 'đã được dùng')
  mustFail(dangNhapDomain.guiOtp(db, 'khongco@gmail.com', 'reset'), 'Không tìm thấy')

  const sent = must(dangNhapDomain.guiOtp(db, mail, 'register'))
  db = sent.db
  const code = sent.value
  assert.equal(code.length, OTP_CONFIG.length)
  mustFail(dangNhapDomain.guiOtp(db, mail, 'register'), 'đợi') // gửi lại quá nhanh

  const wrong = code === '000000' ? '111111' : '000000'
  for (let i = 1; i <= OTP_CONFIG.maxWrongTries; i++) {
    const r = dangNhapDomain.xacNhanOtpDangKy(db, mail, wrong)
    assert.ok('error' in r && r.db, 'sai mã phải ghi nhận lại số lần thử')
    db = r.db!
  }
  mustFail(dangNhapDomain.xacNhanOtpDangKy(db, mail, code), 'sai quá nhiều') // đã hết lượt, đúng mã cũng không được

  // Làm lại từ đầu với mã mới
  db = fresh()
  const ok1 = must(dangNhapDomain.guiOtp(db, mail, 'register'))
  db = must(dangNhapDomain.xacNhanOtpDangKy(ok1.db, mail, ok1.value)).db
  mustFail(dangNhapDomain.dangKy(db, { ...input, password: '123' }), 'ít nhất')
  mustFail(dangNhapDomain.dangKy(db, { ...input, confirm: 'khac' }), 'không khớp')
  mustFail(dangNhapDomain.dangKy(db, { ...input, phone: '123' }), 'Số điện thoại')
  mustFail(dangNhapDomain.dangKy(db, { ...input, username: 'benhnhan' }), 'đã tồn tại')
  const reg = must(dangNhapDomain.dangKy(db, input))
  assert.equal(reg.db.accounts.at(-1)?.role, 'patient')
  assert.equal(reg.db.patients.at(-1)?.phone, '0911 222 333')
  assert.ok(reg.db.sessionUserId)
  mustFail(dangNhapDomain.dangKy(reg.db, { ...input, username: 'moi.khac' }), 'đã được dùng') // mã OTP chỉ dùng 1 lần, Gmail đã có tài khoản
})

test('quên mật khẩu: đổi được bằng OTP, mật khẩu cũ hết tác dụng', () => {
  let db = fresh()
  const sent = must(dangNhapDomain.guiOtp(db, 'nguyenvanan@gmail.com', 'reset'))
  db = sent.db
  mustFail(dangNhapDomain.datLaiMatKhau(db, 'nguyenvanan@gmail.com', sent.value, '123', '123'), 'ít nhất')
  mustFail(dangNhapDomain.datLaiMatKhau(db, 'nguyenvanan@gmail.com', sent.value, 'matkhau1', 'matkhau2'), 'chưa khớp')
  db = must(dangNhapDomain.datLaiMatKhau(db, 'nguyenvanan@gmail.com', sent.value, 'matkhau1', 'matkhau1')).db
  mustFail(dangNhapDomain.dangNhap(db, 'benhnhan', '123456'), 'Sai')
  must(dangNhapDomain.dangNhap(db, 'benhnhan', 'matkhau1'))
  mustFail(dangNhapDomain.datLaiMatKhau(db, 'nguyenvanan@gmail.com', sent.value, 'matkhau3', 'matkhau3'), 'chưa yêu cầu') // mã đã dùng
})

// ---- Đặt lịch ----

test('đặt lịch: kiểm tra giờ, ngày, bác sĩ, trùng lịch', () => {
  let db = as(fresh(), 'benhnhan')
  const before = db.appointments.length
  db = must(datLichDomain.datLich(db, { doctorId: 3, ...slot(1, '10:00'), reason: 'Ho' })).db
  assert.equal(db.appointments.length, before + 1)

  mustFail(datLichDomain.datLich(db, { doctorId: 3, ...slot(1, '10:00'), reason: '' }), 'đã có một lịch khám khác') // đặt lại đúng giờ mình đã đặt
  mustFail(datLichDomain.datLich(db, { doctorId: 4, ...slot(1, '10:00'), reason: '' }), 'đã có một lịch khám khác') // 1 người không khám 2 nơi cùng giờ
  mustFail(datLichDomain.datLich(db, { doctorId: 4, date: congNgay(TODAY, 8), time: '10:00', reason: '' }), '7 ngày')
  mustFail(datLichDomain.datLich(db, { doctorId: 4, date: congNgay(TODAY, -1), time: '10:00', reason: '' }), '7 ngày')
  mustFail(datLichDomain.datLich(db, { doctorId: 4, ...slot(2, '12:00'), reason: '' }), 'không hợp lệ')
  mustFail(datLichDomain.datLich(db, { doctorId: 99, ...slot(2), reason: '' }), 'Không tìm thấy bác sĩ')
  mustFail(datLichDomain.datLich(db, { doctorId: 4, ...slot(2), reason: 'x'.repeat(256) }), 'quá dài')
  mustFail(datLichDomain.datLich(fresh(), { doctorId: 4, ...slot(2), reason: '' }), 'đăng nhập')
  mustFail(datLichDomain.datLich(as(fresh(), 'letan'), { doctorId: 4, ...slot(2), reason: '' }), 'không có quyền')
})

test('đặt lịch: mỗi khung giờ nhận tối đa 3 người, người thứ 4 bị từ chối, hủy 1 người thì có chỗ lại', () => {
  // Bác sĩ 3 (Hà), khung 10:00 ngày mai: cho 3 bệnh nhân khác đã đặt sẵn
  let db = fresh()
  const others = [2, 3, 4].map((patientId, i) => ({
    id: 100 + i, patientId, doctorId: 3, date: congNgay(TODAY, 1), time: '10:00',
    status: 'booked' as const, queueNo: null, walkIn: false, recheck: 'none' as const,
  }))
  db = as({ ...db, appointments: [...db.appointments, ...others] }, 'benhnhan')
  mustFail(datLichDomain.datLich(db, { doctorId: 3, ...slot(1, '10:00'), reason: '' }), 'đã đủ 3')
  // Bệnh nhân khác hủy -> còn chỗ cho An
  const freed = { ...db, appointments: db.appointments.map((a) => (a.id === 100 ? { ...a, status: 'cancelled' as const } : a)) }
  must(datLichDomain.datLich(freed, { doctorId: 3, ...slot(1, '10:00'), reason: '' }))
})

test('đặt lịch: bác sĩ bị khóa thì không nhận lịch', () => {
  // Bác sĩ Long (tài khoản 10) hết lịch hẹn thì khóa được
  let db = as({ ...fresh(), appointments: fresh().appointments.filter((a) => a.doctorId !== 4) }, 'admin')
  db = must(quanTri.khoaMoKhoa(db, 10)).db
  assert.equal(doctorViews(db).find((d) => d.id === 4)?.bookable, false)
  db = as(db, 'benhnhan')
  mustFail(datLichDomain.datLich(db, { doctorId: 4, ...slot(1), reason: '' }), 'không nhận lịch')
})

test('đổi lịch: sửa chính lịch cũ, không tạo thêm lịch', () => {
  let db = as(fresh(), 'benhnhan')
  db = must(datLichDomain.datLich(db, { doctorId: 3, ...slot(1, '10:00'), reason: 'Ho' })).db
  const id = db.appointments.at(-1)!.id
  const count = db.appointments.length
  mustFail(datLichDomain.doiLich(db, id, { doctorId: 3, ...slot(1, '10:00'), reason: 'Ho' }), 'chưa chọn')
  db = must(datLichDomain.doiLich(db, id, { doctorId: 3, ...slot(2, '14:00'), reason: 'Ho' })).db
  assert.equal(db.appointments.length, count)
  assert.equal(db.appointments.find((a) => a.id === id)?.time, '14:00')
  // lịch đã đến thì không đổi được
  db = must(leTanDomain.xacNhanDaDen(as(db, 'letan'), 2)).db
  mustFail(datLichDomain.doiLich(as(db, 'benhnhan'), 2, { doctorId: 1, ...slot(1, '08:00'), reason: '' }), 'Chỉ đổi')
})

test('hủy lịch: chỉ hủy lịch của mình khi còn "Đã đặt"', () => {
  let db = as(fresh(), 'benhnhan')
  db = must(datLichDomain.huyLich(db, 2)).db // lịch của An hôm nay
  assert.equal(db.appointments.find((a) => a.id === 2)?.status, 'cancelled')
  mustFail(datLichDomain.huyLich(db, 2), 'Chỉ hủy')
  mustFail(datLichDomain.huyLich(db, 3), 'Không tìm thấy lịch hẹn của bạn') // lịch người khác
  // giải phóng khung giờ sau khi hủy
  const rebook = must(datLichDomain.datLich(db, { doctorId: 1, date: TODAY, time: '09:00', reason: '' }))
  assert.ok(rebook.db)
})

// ---- Lễ tân ----

test('lễ tân: xác nhận đến cấp số tăng dần, không cấp 2 lần, không xác nhận lịch ngày khác', () => {
  let db = as(fresh(), 'letan')
  assert.equal(nextQueueNo(db, TODAY), 4)
  const r = must(leTanDomain.xacNhanDaDen(db, 2))
  assert.equal(r.value, 4)
  db = r.db
  mustFail(leTanDomain.xacNhanDaDen(db, 2), 'Chỉ xác nhận')
  assert.equal(must(leTanDomain.xacNhanDaDen(db, 3)).value, 5)

  // lịch ngày mai
  let db2 = as(fresh(), 'benhnhan')
  db2 = must(datLichDomain.datLich(db2, { doctorId: 3, ...slot(1, '10:00'), reason: '' })).db
  db2 = as(db2, 'letan')
  mustFail(leTanDomain.xacNhanDaDen(db2, db2.appointments.at(-1)!.id), 'chưa đến ngày')
  mustFail(leTanDomain.xacNhanDaDen(as(fresh(), 'benhnhan'), 2), 'không có quyền')
})

test('khám vãng lai: tạo hồ sơ mới, dùng lại hồ sơ cũ, không cấp số 2 lần', () => {
  let db = as(fresh(), 'letan')
  const patients = db.patients.length
  const walk = { name: '  Hồ  Văn Mới ', phone: '0977 111 222', birthYear: 1990, gender: 'male' as const, doctorId: 1, reason: 'Sốt' }
  const r = must(leTanDomain.dangKyVangLai(db, walk))
  db = r.db
  assert.equal(r.value, 4)
  assert.equal(db.patients.length, patients + 1)
  assert.equal(db.patients.at(-1)?.name, 'Hồ Văn Mới')
  assert.equal(db.appointments.at(-1)?.walkIn, true)
  mustFail(leTanDomain.dangKyVangLai(db, walk), 'đang chờ khám') // bấm 2 lần
  mustFail(leTanDomain.dangKyVangLai(db, { ...walk, phone: '123' }), 'Số điện thoại')
  mustFail(leTanDomain.dangKyVangLai(db, { ...walk, name: 'A', phone: '0977111223' }), 'họ và tên')
  mustFail(leTanDomain.dangKyVangLai(db, { ...walk, doctorId: 99, phone: '0977111223' }), 'chọn bác sĩ')

  // Khám xong rồi quay lại khám tiếp trong ngày: dùng lại hồ sơ, không tạo thêm
  const An = db.patients.find((p) => p.name === 'Nguyễn Văn An')!
  const conv = must(leTanDomain.dangKyVangLai(db, { name: An.name, phone: An.phone, birthYear: null, gender: null, doctorId: 1, reason: '' }))
  assert.equal(conv.db.patients.length, db.patients.length) // An đã có hồ sơ
  assert.equal(conv.db.appointments.length, db.appointments.length) // An đã đặt trước hôm nay -> chuyển thành đã đến, không tạo lịch mới
  assert.equal(conv.db.appointments.find((a) => a.id === 2)?.status, 'arrived')
  assert.equal(conv.db.appointments.find((a) => a.id === 2)?.walkIn, false)
})

test('hai người dùng chung số điện thoại vẫn là 2 hồ sơ riêng', () => {
  const db = as(fresh(), 'letan')
  const trang = db.patients.find((p) => p.name === 'Phạm Thu Trang')!
  const han = db.patients.find((p) => p.name.includes('Gia Hân'))!
  assert.notEqual(trang.id, han.id)
  assert.equal(trang.phone, han.phone)
  const r = must(leTanDomain.dangKyVangLai(db, { name: 'Bé Phạm Thu Mai', phone: trang.phone, birthYear: 2020, gender: 'female', doctorId: 2, reason: '' }))
  assert.equal(r.db.patients.length, db.patients.length + 1)
})

test('sửa hồ sơ: kiểm tra số điện thoại, trùng hồ sơ, tên đồng bộ sang tài khoản', () => {
  let db = as(fresh(), 'letan')
  mustFail(leTanDomain.capNhatBenhNhan(db, 1, { name: 'Nguyễn Văn An', phone: '999', birthYear: 2001, gender: 'male' }), 'Số điện thoại')
  mustFail(leTanDomain.capNhatBenhNhan(db, 1, { name: 'Nguyễn Văn An', phone: '0901 234 567', birthYear: 3000, gender: 'male' }), 'Năm sinh')
  mustFail(leTanDomain.capNhatBenhNhan(db, 6, { name: 'Phạm Thu Trang', phone: '0987654321', birthYear: 2019, gender: 'female' }), 'trùng')
  db = must(leTanDomain.capNhatBenhNhan(db, 1, { name: 'Nguyễn Văn Ân', phone: '0901234567', birthYear: 2001, gender: 'male' })).db
  assert.equal(db.patients.find((p) => p.id === 1)?.phone, '0901 234 567')
  assert.equal(findAccount(db, 1)?.name, 'Nguyễn Văn Ân')
})

// ---- Khám, thuốc, thu tiền: một lượt trọn vẹn ----

test('quy trình khám -> kê đơn -> tính tiền thuốc -> thu tiền -> giao thuốc', () => {
  let db = fresh()

  // Bác sĩ Minh Anh khám Bích (lịch #1, đã đến)
  db = as(db, 'bacsi')
  const exam = { appointmentId: 1, symptom: 'Đau họng', diagnosis: 'Viêm họng', lines: [{ medicineId: 1, qty: 1 }, { medicineId: 2, qty: 2 }], recheck: '2w' as const }
  mustFail(khamBenhDomain.ketThucKham(db, { ...exam, diagnosis: ' ' }), 'chẩn đoán')
  mustFail(khamBenhDomain.ketThucKham(db, { ...exam, symptom: '' }), 'triệu chứng')
  mustFail(khamBenhDomain.ketThucKham(db, { ...exam, lines: [{ medicineId: 1, qty: 0 }] }), 'Số lượng')
  mustFail(khamBenhDomain.ketThucKham(db, { ...exam, lines: [{ medicineId: 1, qty: 1 }, { medicineId: 1, qty: 1 }] }), '2 lần')
  mustFail(khamBenhDomain.ketThucKham(db, { ...exam, lines: [{ medicineId: 99, qty: 1 }] }), 'danh mục')
  mustFail(khamBenhDomain.ketThucKham(db, { ...exam, appointmentId: 6 }), 'danh sách khám của bạn') // bệnh nhân của bác sĩ khác
  mustFail(khamBenhDomain.ketThucKham(db, { ...exam, appointmentId: 2 }), 'đang chờ khám') // chưa đến
  db = must(khamBenhDomain.ketThucKham(db, exam)).db
  mustFail(khamBenhDomain.ketThucKham(db, exam), 'đang chờ khám') // bấm 2 lần không tạo 2 hóa đơn
  assert.equal(db.invoices.length, 1)
  assert.equal(db.prescriptions.length, 1)
  assert.equal(invoiceOf(db, 1)?.visitFee, 50000)
  assert.equal(invoiceOf(db, 1)?.drugFee, null) // chờ dược sĩ

  // Đổi giá thuốc sau khi kê: đơn cũ giữ giá lúc kê
  let adminDb = as(db, 'admin')
  adminDb = must(quanTri.luuThuoc(adminDb, { id: 1, name: 'Thuốc ho (mẫu)', unit: 'chai', price: 99000 })).db
  db = { ...db, medicines: adminDb.medicines }

  // Thu ngân chưa thu được vì dược sĩ chưa tính tiền thuốc
  let cashier = as(db, 'thungan')
  mustFail(thanhToanDomain.thanhToanHoaDon(cashier, 1, 'cash'), 'chưa tính tiền thuốc')

  // Dược sĩ tính tiền thuốc: 45.000 + 2 x 18.000 = 81.000
  let pharmacist = as(db, 'duocsi')
  mustFail(duocSiDomain.giaoThuoc(pharmacist, 1), 'chưa thanh toán')
  mustFail(duocSiDomain.tinhTienThuoc(as(db, 'thungan'), 1), 'không có quyền')
  db = must(duocSiDomain.tinhTienThuoc(pharmacist, 1)).db
  assert.equal(invoiceOf(db, 1)?.drugFee, 81000)
  assert.equal(prescriptionOf(db, 1)?.status, 'waitingPay')
  mustFail(duocSiDomain.tinhTienThuoc(db, 1), 'đã được tính tiền')

  // Chưa thanh toán thì chưa giao thuốc
  pharmacist = as(db, 'duocsi')
  mustFail(duocSiDomain.giaoThuoc(pharmacist, 1), 'chưa thanh toán')

  // Thu ngân: chỉ thu tiền mặt, không thu 2 lần
  cashier = as(db, 'thungan')
  mustFail(thanhToanDomain.thanhToanHoaDon(cashier, 1, 'transfer'), 'chưa được hỗ trợ')
  db = must(thanhToanDomain.thanhToanHoaDon(cashier, 1, 'cash')).db
  assert.equal(invoiceOf(db, 1)?.paid, true)
  assert.equal(invoiceOf(db, 1)?.paidDate, TODAY)
  assert.equal(invoiceOf(db, 1)?.cashierId, 5)
  assert.equal(prescriptionOf(db, 1)?.status, 'paid')
  mustFail(thanhToanDomain.thanhToanHoaDon(db, 1, 'cash'), 'đã thanh toán')

  // Giờ mới giao được thuốc
  db = must(duocSiDomain.giaoThuoc(as(db, 'duocsi'), 1)).db
  assert.equal(prescriptionOf(db, 1)?.status, 'delivered')
  assert.equal(prescriptionOf(db, 1)?.deliveredDate, TODAY)
  mustFail(duocSiDomain.giaoThuoc(db, 1), 'đã giao')

  // Lịch sử khám của Bích có đúng 1 lần, đã thanh toán đủ 131.000
  const h = visitHistory(db, 2)
  assert.equal(h.length, 1)
  assert.equal(h[0].visitFee + (h[0].drugFee ?? 0), 50000 + 81000)
  assert.equal(h[0].paid, true)
})

test('khám không kê thuốc: tiền thuốc bằng 0, thu ngân thu ngay', () => {
  let db = as(fresh(), 'bacsi')
  db = must(khamBenhDomain.ketThucKham(db, { appointmentId: 1, symptom: 'Mệt', diagnosis: 'Thiếu ngủ', lines: [], recheck: 'none' })).db
  assert.equal(db.prescriptions.length, 0)
  assert.equal(invoiceOf(db, 1)?.drugFee, 0)
  db = must(thanhToanDomain.thanhToanHoaDon(as(db, 'thungan'), 1, 'cash')).db
  assert.equal(invoiceOf(db, 1)?.paid, true)
})

test('thuốc ngừng bán không kê được; sửa bệnh án chỉ trong ngày và chỉ bác sĩ đã khám', () => {
  let db = as(fresh(), 'admin')
  db = must(quanTri.batTatThuoc(db, 3)).db
  db = as(db, 'bacsi')
  mustFail(khamBenhDomain.ketThucKham(db, { appointmentId: 1, symptom: 'a', diagnosis: 'b', lines: [{ medicineId: 3, qty: 1 }], recheck: 'none' }), 'ngừng bán')
  db = must(khamBenhDomain.ketThucKham(db, { appointmentId: 1, symptom: 'a', diagnosis: 'b', lines: [], recheck: 'none' })).db
  db = must(khamBenhDomain.suaBenhAn(db, { appointmentId: 1, symptom: 'a2', diagnosis: 'b2', recheck: '1w' })).db
  assert.equal(db.appointments.find((a) => a.id === 1)?.diagnosis, 'b2')
  mustFail(khamBenhDomain.suaBenhAn(db, { appointmentId: 1, symptom: '', diagnosis: 'x', recheck: 'none' }), 'triệu chứng')
  mustFail(khamBenhDomain.suaBenhAn(as(db, 'bacsi.nhi'), { appointmentId: 1, symptom: 'x', diagnosis: 'y', recheck: 'none' }), 'danh sách khám của bạn')
  mustFail(khamBenhDomain.suaBenhAn(db, { appointmentId: 2, symptom: 'x', diagnosis: 'y', recheck: 'none' }), 'khám xong')
})

// ---- Quản trị: khóa / xóa tài khoản ----

test('quản trị: tạo nhân viên, trùng tên đăng nhập hoặc Gmail, bác sĩ mới có hồ sơ bác sĩ', () => {
  let db = as(fresh(), 'admin')
  const base = { name: 'Vũ Thị Mai', username: 'mai.vu', email: 'mai.vu@gmail.com', role: 'receptionist' as const }
  mustFail(quanTri.taoTaiKhoanNhanVien(db, { ...base, username: 'letan' }), 'đã tồn tại')
  mustFail(quanTri.taoTaiKhoanNhanVien(db, { ...base, email: 'letan@phongkham.vn' }), 'đã được dùng')
  mustFail(quanTri.taoTaiKhoanNhanVien(db, { ...base, username: 'Có Dấu' }), 'Tên đăng nhập')
  mustFail(quanTri.taoTaiKhoanNhanVien(db, { ...base, email: 'sai' }), 'Gmail')
  mustFail(quanTri.taoTaiKhoanNhanVien(db, { ...base, role: 'doctor' }), 'chuyên khoa')
  mustFail(quanTri.taoTaiKhoanNhanVien(db, { ...base, role: 'doctor', specialty: 'Nhi', price: -5 }), 'Tiền khám')
  mustFail(quanTri.taoTaiKhoanNhanVien(as(fresh(), 'letan'), base), 'không có quyền')

  const doctors = db.doctors.length
  db = must(quanTri.taoTaiKhoanNhanVien(db, { ...base, role: 'doctor', specialty: 'Nhi', price: 55000 })).db
  assert.equal(db.doctors.length, doctors + 1)
  assert.equal(db.doctors.at(-1)?.accountId, db.accounts.at(-1)?.id)
  assert.equal(quanTri.goiYTenDangNhap(db, 'Nguyễn Văn Mai'), 'bacsi.mai')
  // mật khẩu mặc định đăng nhập được
  must(dangNhapDomain.dangNhap(db, 'mai.vu', '123456'))
})

test('khóa tài khoản: không tự khóa, không khóa admin, bác sĩ còn lịch thì không khóa', () => {
  let db = as(fresh(), 'admin')
  mustFail(quanTri.khoaMoKhoa(db, 6), 'tự khóa')
  mustFail(quanTri.khoaMoKhoa(db, 3), 'còn') // bác sĩ Minh Anh còn lịch hôm nay
  db = must(quanTri.khoaMoKhoa(db, 1)).db // khóa bệnh nhân
  mustFail(dangNhapDomain.dangNhap(db, 'benhnhan', '123456'), 'bị khóa')
  db = must(quanTri.khoaMoKhoa(db, 1)).db // mở lại
  must(dangNhapDomain.dangNhap(db, 'benhnhan', '123456'))

  // Người đang đăng nhập bị khóa thì phiên mất hiệu lực ngay
  let patientDb = as(fresh(), 'benhnhan')
  patientDb = { ...patientDb, accounts: patientDb.accounts.map((a) => (a.id === 1 ? { ...a, locked: true } : a)) }
  mustFail(datLichDomain.datLich(patientDb, { doctorId: 3, ...slot(1), reason: '' }), 'đăng nhập')
})

test('xóa tài khoản: chỉ xóa khi chưa có dữ liệu, còn lại chỉ khóa', () => {
  let db = as(fresh(), 'admin')
  assert.equal(accountUsage(db, findAccount(db, 7)!).deletable, true) // lễ tân bị khóa, chưa từng đăng nhập
  assert.equal(accountUsage(db, findAccount(db, 2)!).deletable, false) // lễ tân đã làm việc
  mustFail(quanTri.xoaTaiKhoan(db, 3), 'chỉ có thể khóa') // bác sĩ đã có lịch hẹn
  mustFail(quanTri.xoaTaiKhoan(db, 1), 'chỉ có thể khóa') // bệnh nhân đã có lịch hẹn và lịch sử
  mustFail(quanTri.xoaTaiKhoan(db, 6), 'tự xóa')
  const before = db.accounts.length
  db = must(quanTri.xoaTaiKhoan(db, 7)).db
  assert.equal(db.accounts.length, before - 1)
  assert.equal(findAccount(db, 7), undefined)

  // Bác sĩ tạo nhầm (chưa có lịch) xóa được, hồ sơ bác sĩ đi theo
  db = must(quanTri.taoTaiKhoanNhanVien(db, { name: 'Tạo Nhầm', username: 'tao.nham', email: 'tn@gmail.com', role: 'doctor', specialty: 'Nhi', price: 50000 })).db
  const mistake = db.accounts.at(-1)!
  const doctors = db.doctors.length
  db = must(quanTri.xoaTaiKhoan(db, mistake.id)).db
  assert.equal(db.doctors.length, doctors - 1)
  assert.ok(!db.doctors.some((d) => d.accountId === mistake.id))

  // Dược sĩ đã tính tiền thuốc thì chỉ khóa được
  let flow = as(fresh(), 'bacsi')
  flow = must(khamBenhDomain.ketThucKham(flow, { appointmentId: 1, symptom: 'a', diagnosis: 'b', lines: [{ medicineId: 1, qty: 1 }], recheck: 'none' })).db
  flow = must(duocSiDomain.tinhTienThuoc(as(flow, 'duocsi'), 1)).db
  assert.equal(accountUsage(flow, findAccount(flow, 4)!).deletable, false)
})

test('danh mục: giá khám/thuốc hợp lệ, tên thuốc không trùng, đổi giá không làm sai hóa đơn cũ', () => {
  let db = as(fresh(), 'admin')
  mustFail(quanTri.luuThuoc(db, { name: 'Thuốc ho (mẫu)', unit: 'chai', price: 1000 }), 'đã có')
  mustFail(quanTri.luuThuoc(db, { name: 'Mới', unit: '', price: 1000 }), 'đơn vị')
  mustFail(quanTri.luuThuoc(db, { name: 'Mới', unit: 'hộp', price: 0 }), 'lớn hơn 0')
  mustFail(quanTri.luuThuoc(db, { name: 'Mới', unit: 'hộp', price: NaN }), 'lớn hơn 0')
  mustFail(quanTri.capNhatBacSi(db, { doctorId: 1, name: 'A', specialty: 'Nội tổng quát', price: 1 }), 'họ tên')
  mustFail(quanTri.capNhatBacSi(db, { doctorId: 1, name: 'BS. Nguyễn Minh Anh', specialty: 'Khoa lạ', price: 50000 }), 'Chuyên khoa')
  mustFail(quanTri.capNhatBacSi(db, { doctorId: 1, name: 'BS. Nguyễn Minh Anh', specialty: 'Nội tổng quát', price: 1.5 }), 'Tiền khám')

  // Khám xong rồi mới đổi giá khám -> hóa đơn cũ giữ 50.000
  let d2 = as(db, 'bacsi')
  d2 = must(khamBenhDomain.ketThucKham(d2, { appointmentId: 1, symptom: 'a', diagnosis: 'b', lines: [], recheck: 'none' })).db
  d2 = must(quanTri.capNhatBacSi(as(d2, 'admin'), { doctorId: 1, name: 'BS. Nguyễn Minh Anh', specialty: 'Nội tổng quát', price: 80000 })).db
  assert.equal(invoiceOf(d2, 1)?.visitFee, 50000)
  assert.equal(d2.doctors.find((d) => d.id === 1)?.price, 80000)
  db = must(quanTri.luuThuoc(db, { name: 'Vitamin D', unit: 'hộp', price: 70000 })).db
  assert.equal(db.medicines.at(-1)?.active, true)
})

test('quyền: không đăng nhập hoặc sai vai trò thì mọi thao tác bị từ chối', () => {
  const none = fresh()
  mustFail(leTanDomain.xacNhanDaDen(none, 2), 'đăng nhập')
  mustFail(khamBenhDomain.ketThucKham(none, { appointmentId: 1, symptom: 'a', diagnosis: 'b', lines: [], recheck: 'none' }), 'đăng nhập')
  mustFail(thanhToanDomain.thanhToanHoaDon(none, 1, 'cash'), 'đăng nhập')
  mustFail(quanTri.khoaMoKhoa(none, 1), 'đăng nhập')
  const patient = as(fresh(), 'benhnhan')
  mustFail(quanTri.xoaTaiKhoan(patient, 7), 'không có quyền')
  mustFail(leTanDomain.dangKyVangLai(patient, { name: 'Abc Def', phone: '0900000000', birthYear: null, gender: null, doctorId: 1, reason: '' }), 'không có quyền')
  mustFail(khamBenhDomain.ketThucKham(as(fresh(), 'duocsi'), { appointmentId: 1, symptom: 'a', diagnosis: 'b', lines: [], recheck: 'none' }), 'không có quyền')
})
