// Kiểm tra các hàm chuyển đổi dữ liệu API <-> giao diện.
// Chạy: npm run test:chuyen-doi (hoặc npx tsx --test tests/chuyen-doi.test.ts)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  gioGhiNhanSangHHmm,
  gioiTinhSangApi,
  gioiTinhTuApi,
  hinhThucThanhToanTuApi,
  mucDichOtpSangApi,
  ngayApiSangGiaoDien,
  ngayGiaoDienSangApi,
  nguoiDungTuApi,
  soTienTuApi,
  trangThaiDonTuApi,
  trangThaiLichChiTietTuApi,
  trangThaiLichSangApi,
  trangThaiLichTuApi,
  vaiTroSangApi,
  vaiTroTuApi,
} from '../src/api/chuyen-doi'

test('chuyển đổi ngày qua lại YYYY-MM-DD <-> dd/MM/yyyy', () => {
  assert.equal(ngayApiSangGiaoDien('2026-11-30'), '30/11/2026')
  assert.equal(ngayApiSangGiaoDien('2026-01-05T10:00:00.000Z'), '05/01/2026')
  assert.equal(ngayGiaoDienSangApi('30/11/2026'), '2026-11-30')
  assert.equal(ngayGiaoDienSangApi('5/1/2026'), '2026-01-05')
})

test('chuyển đổi giờ ghi nhận ISO UTC sang HH:mm múi giờ Asia/Ho_Chi_Minh', () => {
  assert.equal(gioGhiNhanSangHHmm('2026-11-30T10:08:16.656Z'), '17:08')
  assert.equal(gioGhiNhanSangHHmm('2026-11-30T17:05:00.000Z'), '00:05')
  assert.equal(gioGhiNhanSangHHmm('08:30:00'), '08:30')
  assert.equal(gioGhiNhanSangHHmm(null), '')
})

test('chuyển đổi vai trò API <-> giao diện', () => {
  assert.equal(vaiTroTuApi('BENH_NHAN'), 'patient')
  assert.equal(vaiTroTuApi('LE_TAN'), 'receptionist')
  assert.equal(vaiTroTuApi('BAC_SI'), 'doctor')
  assert.equal(vaiTroTuApi('DUOC_SI'), 'pharmacist')
  assert.equal(vaiTroTuApi('THU_NGAN'), 'cashier')
  assert.equal(vaiTroTuApi('ADMIN'), 'admin')

  assert.equal(vaiTroSangApi('patient'), 'BENH_NHAN')
  assert.equal(vaiTroSangApi('admin'), 'ADMIN')
})

test('chuyển đổi trạng thái lịch hẹn và giữ cờ KHONG_DEN', () => {
  assert.equal(trangThaiLichTuApi('DA_DAT'), 'booked')
  assert.equal(trangThaiLichTuApi('DA_DEN'), 'arrived')
  assert.equal(trangThaiLichTuApi('DANG_KHAM'), 'arrived')
  assert.equal(trangThaiLichTuApi('DA_KHAM'), 'done')
  assert.equal(trangThaiLichTuApi('DA_HUY'), 'cancelled')
  assert.equal(trangThaiLichTuApi('KHONG_DEN'), 'cancelled')

  assert.deepEqual(trangThaiLichChiTietTuApi('KHONG_DEN'), { status: 'cancelled', khongDen: true })
  assert.deepEqual(trangThaiLichChiTietTuApi('DA_HUY'), { status: 'cancelled', khongDen: false })
  assert.equal(trangThaiLichSangApi('booked'), 'DA_DAT')
})

test('chuyển đổi giới tính, tiền và người dùng', () => {
  assert.equal(gioiTinhTuApi('NAM'), 'male')
  assert.equal(gioiTinhTuApi('NU'), 'female')
  assert.equal(gioiTinhTuApi(null), null)
  assert.equal(gioiTinhSangApi('male'), 'NAM')
  assert.equal(gioiTinhSangApi('female'), 'NU')
  assert.equal(gioiTinhSangApi(null), null)

  assert.equal(soTienTuApi('50000'), 50000)
  assert.equal(soTienTuApi(120000), 120000)
  assert.equal(soTienTuApi(null), 0)

  assert.equal(mucDichOtpSangApi('register'), 'DANG_KY')
  assert.equal(mucDichOtpSangApi('reset'), 'QUEN_MAT_KHAU')

  assert.deepEqual(
    nguoiDungTuApi({ id: 1, tenDangNhap: 'benhnhan', email: 'a@gmail.com', hoTen: 'Nguyễn Văn An', vaiTro: 'BENH_NHAN' }),
    { id: 1, username: 'benhnhan', email: 'a@gmail.com', name: 'Nguyễn Văn An', role: 'patient' },
  )

  assert.equal(hinhThucThanhToanTuApi('TIEN_MAT'), 'cash')
  assert.equal(hinhThucThanhToanTuApi(null), null)
  assert.equal(trangThaiDonTuApi('waitingPay'), 'waitingPay')
  assert.equal(trangThaiDonTuApi('KHONG_HOP_LE'), null)
})
