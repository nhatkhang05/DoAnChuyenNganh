import { goiApi } from './client'
import type { NguoiDungApi } from './chuyen-doi'

export interface KetQuaDangNhapApi {
  token: string
  user: NguoiDungApi
}

export type MucDichOtpApi = 'DANG_KY' | 'QUEN_MAT_KHAU'

export interface DangKyApiInput {
  hoTen: string
  soDienThoai: string
  email: string
  tenDangNhap: string
  matKhau: string
  xacNhanMatKhau: string
  code: string
}

export interface DatLaiMatKhauApiInput {
  email: string
  code: string
  matKhauMoi: string
  xacNhan: string
}

export function dangNhapApi(identifier: string, password: string) {
  return goiApi<KetQuaDangNhapApi>('POST', '/auth/login', { identifier, password })
}

export function layThongTinMeApi() {
  return goiApi<NguoiDungApi>('GET', '/auth/me')
}

export function guiOtpApi(email: string, purpose: MucDichOtpApi) {
  return goiApi<{ message: string }>('POST', '/auth/otp', { email, purpose })
}

export function xacNhanOtpApi(email: string, code: string) {
  return goiApi<{ ok: boolean }>('POST', '/auth/otp/verify', { email, code })
}

export function dangKyApi(input: DangKyApiInput) {
  return goiApi<KetQuaDangNhapApi>('POST', '/auth/register', input)
}

export function datLaiMatKhauApi(input: DatLaiMatKhauApiInput) {
  return goiApi<{ message: string }>('POST', '/auth/reset-password', input)
}
