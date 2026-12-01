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
  ngayGioGhiNhanSangGiaoDien,
  nguoiDungTuApi,
  soTienTuApi,
  trangThaiDonTuApi,
  trangThaiLichChiTietTuApi,
  trangThaiLichSangApi,
  trangThaiLichTuApi,
  vaiTroSangApi,
  vaiTroTuApi,
} from '../src/api/chuyen-doi'
import { goiYBacSiCungChuyenKhoa, type BacSiBenhNhan } from '../src/api/benh-nhan'
import { LoiApi } from '../src/api/client'
import { laLoiDenTre, trichGoiYHetCho } from '../src/api/le-tan'
import { congNgayApi, laChuNhatApi, tenThuApi, thuHaiCuaTuanApi } from '../src/lib/ngay-thang'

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

test('nhận diện lỗi DEN_TRE và gợi ý bác sĩ hết chỗ từ LoiApi', () => {
  const loiTre = new LoiApi('Bệnh nhân đến trễ hơn 30 phút.', 409, {
    message: 'Bệnh nhân đến trễ hơn 30 phút.',
    code: 'DEN_TRE',
  })
  assert.equal(laLoiDenTre(loiTre), true)
  assert.equal(trichGoiYHetCho(loiTre), null)

  const loiHetCho = new LoiApi('Bác sĩ này hôm nay đã hết chỗ.', 409, {
    message: 'Bác sĩ này hôm nay đã hết chỗ.',
    options: {
      otherDay: true,
      suggestions: [{ doctorId: 2, fullName: 'BS. Trần B', freeSpots: 4 }],
    },
  })
  assert.equal(laLoiDenTre(loiHetCho), false)
  assert.deepEqual(trichGoiYHetCho(loiHetCho), [{ doctorId: 2, fullName: 'BS. Trần B', freeSpots: 4 }])

  const loiKhac = new LoiApi('Bệnh nhân đã có một lịch khám khác vào đúng giờ này.', 409)
  assert.equal(laLoiDenTre(loiKhac), false)
  assert.equal(trichGoiYHetCho(loiKhac), null)
})

test('tính thứ Hai của tuần và nhận diện Chủ nhật theo YYYY-MM-DD', () => {
  assert.equal(thuHaiCuaTuanApi('2026-12-01'), '2026-11-30') // Thứ 3 -> Thứ 2
  assert.equal(thuHaiCuaTuanApi('2026-12-06'), '2026-11-30') // Chủ nhật -> Thứ 2 cùng tuần
  assert.equal(congNgayApi('2026-11-30', 6), '2026-12-06')
  assert.equal(laChuNhatApi('2026-12-06'), true)
  assert.equal(laChuNhatApi('2026-12-05'), false)
  assert.equal(tenThuApi('2026-11-30'), 'Thứ 2')
  assert.equal(tenThuApi('2026-12-06'), 'Chủ nhật')
})

test('định dạng ngày giờ thông báo theo múi giờ Việt Nam', () => {
  assert.equal(ngayGioGhiNhanSangGiaoDien('2026-11-30T10:08:16.656Z'), '17:08 · 30/11/2026')
  assert.equal(ngayGioGhiNhanSangGiaoDien('2026-11-30T17:05:00.000Z'), '00:05 · 01/12/2026')
  assert.equal(ngayGioGhiNhanSangGiaoDien(null), '')
  assert.equal(ngayGioGhiNhanSangGiaoDien('khong-hop-le'), '')
})

test('gợi ý bác sĩ cùng chuyên khoa còn lịch khi bác sĩ đang chọn không có ca', () => {
  const taoBs = (id: number, fullName: string, specialtyId: number, specialty: string, hasShift: boolean, freeSpots: number): BacSiBenhNhan => ({
    id,
    fullName,
    specialtyId,
    specialty,
    price: 150000,
    title: null,
    position: null,
    strengths: null,
    experienceYears: null,
    intro: null,
    hasShift,
    freeSpots,
  })

  const ds: BacSiBenhNhan[] = [
    taoBs(1, 'BS. A', 1, 'Nội tổng quát', false, 0),
    taoBs(2, 'BS. B', 1, 'Nội tổng quát', true, 4),
    taoBs(3, 'BS. C', 1, 'Nội tổng quát', true, 0),
    taoBs(4, 'BS. D', 2, 'Nhi', false, 0),
  ]

  const g1 = goiYBacSiCungChuyenKhoa(ds, ds[0])
  assert.deepEqual(g1.conLich.map((d) => d.fullName), ['BS. B'])
  assert.equal(g1.thongBao, 'Bác sĩ cùng chuyên khoa còn lịch: BS. B')

  const g2 = goiYBacSiCungChuyenKhoa(ds, ds[3])
  assert.deepEqual(g2.conLich, [])
  assert.equal(g2.coBacSiCoCaHetCho, false)
  assert.equal(g2.thongBao, 'Ngày này chưa có lịch khám, vui lòng chọn ngày khác.')

  const dsHetCho = [taoBs(1, 'BS. A', 1, 'Nội tổng quát', false, 0), taoBs(3, 'BS. C', 1, 'Nội tổng quát', true, 0)]
  const g3 = goiYBacSiCungChuyenKhoa(dsHetCho, dsHetCho[0])
  assert.deepEqual(g3.conLich, [])
  assert.equal(g3.coBacSiCoCaHetCho, true)
  assert.match(g3.thongBao, /hết chỗ/)
})
