
// Danh sách mọi thao tác mà giao diện được phép gọi. Mỗi thao tác là 1 hàm trong store/domain/.
import { createContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { DEMO_TOOLS } from '../env'
import { taoDuLieuMau } from '../data/du-lieu-mau'
import type { Account, ClinicDB, DoctorView, OtpPurpose, PaymentMethod } from '../types'
import { clearSavedDb, DB_KEY, loadDb, saveDb } from './db'
import * as quanTri from './domain/quan-tri'
import type { NhanVienInput, BacSiInput, ThuocInput } from './domain/quan-tri'
import * as dangNhapDomain from './domain/dang-nhap'
import type { DangKyInput } from './domain/dang-nhap'
import * as thanhToanDomain from './domain/thanh-toan'
import * as datLichDomain from './domain/dat-lich'
import type { DatLichInput } from './domain/dat-lich'
import * as khamBenhDomain from './domain/kham-benh'
import type { KhamInput, SuaBenhAnInput } from './domain/kham-benh'
import * as duocSiDomain from './domain/duoc-si'
import * as leTanDomain from './domain/le-tan'
import type { BenhNhanInput, VangLaiInput } from './domain/le-tan'
import type { Outcome } from './result'
import { doctorViews, sessionUser } from './selectors'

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

export function ClinicProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<ClinicDB>(loadDb)
  const dbRef = useRef<ClinicDB>(db)

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== null && e.key !== DB_KEY) return
      const fresh = loadDb()
      dbRef.current = fresh
      setDb(fresh)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const actions = useMemo(() => {
    const commit = (next: ClinicDB) => {
      dbRef.current = next
      setDb(next)
      saveDb(next)
    }

    function run<T>(rule: (current: ClinicDB) => Outcome<T>): Reply<T> {
      const out = rule(dbRef.current)
      if ('error' in out) {
        if (out.db) commit(out.db)
        return { error: out.error }
      }
      commit(out.db)
      return { value: out.value }
    }

    const act = (rule: (current: ClinicDB) => Outcome): string | null => {
      const r = run(rule)
      return 'error' in r ? r.error : null
    }

    const actionSet: Omit<ClinicStore, 'db' | 'nguoiDung' | 'danhSachBacSi'> = {
      dangNhap: (identifier, password) => act((d) => dangNhapDomain.dangNhap(d, identifier, password)),
      dangXuat: () => void run(dangNhapDomain.dangXuat),
      guiOtp: (email, purpose) => run((d) => dangNhapDomain.guiOtp(d, email, purpose)),
      xacNhanOtpDangKy: (email, code) => act((d) => dangNhapDomain.xacNhanOtpDangKy(d, email, code)),
      dangKy: (input) => act((d) => dangNhapDomain.dangKy(d, input)),
      datLaiMatKhau: (email, code, pw, confirm) => act((d) => dangNhapDomain.datLaiMatKhau(d, email, code, pw, confirm)),

      datLich: (input) => act((d) => datLichDomain.datLich(d, input)),
      doiLich: (id, input) => act((d) => datLichDomain.doiLich(d, id, input)),
      huyLich: (id) => act((d) => datLichDomain.huyLich(d, id)),

      xacNhanDaDen: (id) => run((d) => leTanDomain.xacNhanDaDen(d, id)),
      dangKyVangLai: (input) => run((d) => leTanDomain.dangKyVangLai(d, input)),
      capNhatBenhNhan: (id, input) => act((d) => leTanDomain.capNhatBenhNhan(d, id, input)),
      capNhatLuotKham: (id, doctorId, reason) => act((d) => leTanDomain.capNhatLuotKham(d, id, doctorId, reason)),

      ketThucKham: (input) => act((d) => khamBenhDomain.ketThucKham(d, input)),
      suaBenhAn: (input) => act((d) => khamBenhDomain.suaBenhAn(d, input)),

      tinhTienThuoc: (id) => act((d) => duocSiDomain.tinhTienThuoc(d, id)),
      giaoThuoc: (id) => act((d) => duocSiDomain.giaoThuoc(d, id)),

      thanhToanHoaDon: (id, method) => act((d) => thanhToanDomain.thanhToanHoaDon(d, id, method)),

      taoTaiKhoanNhanVien: (input) => act((d) => quanTri.taoTaiKhoanNhanVien(d, input)),
      khoaMoKhoa: (id) => act((d) => quanTri.khoaMoKhoa(d, id)),
      xoaTaiKhoan: (id) => act((d) => quanTri.xoaTaiKhoan(d, id)),
      capNhatBacSi: (input) => act((d) => quanTri.capNhatBacSi(d, input)),
      luuThuoc: (input) => act((d) => quanTri.luuThuoc(d, input)),
      batTatThuoc: (id) => act((d) => quanTri.batTatThuoc(d, id)),

      resetDemoData: () => {
        if (!DEMO_TOOLS) return
        clearSavedDb()
        commit({ ...taoDuLieuMau(), sessionUserId: null })
      },
    }
    return actionSet
  }, [])

  const store = useMemo<ClinicStore>(
    () => ({ ...actions, db, nguoiDung: sessionUser(db), danhSachBacSi: doctorViews(db) }),
    [actions, db],
  )

  return <ClinicContext.Provider value={store}>{children}</ClinicContext.Provider>
}
