// Danh sách mọi thao tác mà giao diện được phép gọi. Mỗi thao tác là 1 hàm trong store/domain/.
import { createContext } from 'react'
import type { Account, ClinicDB, DoctorView, OtpPurpose, PaymentMethod } from '../types'
import type { NhanVienInput, BacSiInput, ThuocInput } from './domain/quan-tri'
import type { DangKyInput } from './domain/dang-nhap'
import type { DatLichInput } from './domain/dat-lich'
import type { KhamInput, SuaBenhAnInput } from './domain/kham-benh'
import type { BenhNhanInput, VangLaiInput } from './domain/le-tan'


export type Failure = string | null

export type Reply<T> = { error: string } | { value: T }

export interface ClinicStore {
  db: ClinicDB
  nguoiDung: Account | null
  danhSachBacSi: DoctorView[]

  dangNhap: (identifier: string, password: string) => Failure
  dangXuat: () => void
  guiOtp: (email: string, purpose: OtpPurpose) => Reply<string>
  xacNhanOtpDangKy: (email: string, code: string) => Failure
  dangKy: (input: DangKyInput) => Failure
  datLaiMatKhau: (email: string, code: string, newPassword: string, confirm: string) => Failure

  datLich: (input: DatLichInput) => Failure
  doiLich: (id: number, input: DatLichInput) => Failure
  huyLich: (id: number) => Failure

  xacNhanDaDen: (id: number) => Reply<number>
  dangKyVangLai: (input: VangLaiInput) => Reply<number>
  capNhatBenhNhan: (id: number, input: BenhNhanInput) => Failure
  capNhatLuotKham: (id: number, doctorId: number, reason: string) => Failure

  ketThucKham: (input: KhamInput) => Failure
  suaBenhAn: (input: SuaBenhAnInput) => Failure

  tinhTienThuoc: (prescriptionId: number) => Failure
  giaoThuoc: (prescriptionId: number) => Failure

  thanhToanHoaDon: (invoiceId: number, method: PaymentMethod) => Failure

  taoTaiKhoanNhanVien: (input: NhanVienInput) => Failure
  khoaMoKhoa: (accountId: number) => Failure
  xoaTaiKhoan: (accountId: number) => Failure
  capNhatBacSi: (input: BacSiInput) => Failure
  luuThuoc: (input: ThuocInput) => Failure
  batTatThuoc: (medicineId: number) => Failure

  resetDemoData: () => void
}

export const ClinicContext = createContext<ClinicStore | null>(null)
