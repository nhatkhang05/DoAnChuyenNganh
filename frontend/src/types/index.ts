// Các kiểu dữ liệu dùng chung.
// Tên trường bám theo CSDL (schema.sql) để sau này backend NestJS trả về gần giống như vầy.

export type Role = 'patient' | 'receptionist' | 'doctor' | 'pharmacist' | 'cashier' | 'admin'
export type Gender = 'male' | 'female'

// ---- Tài khoản và hồ sơ ----

export interface Account {
  id: number
  name: string
  username: string
  password: string // CHỈ để chạy thử khi chưa có backend. Backend sẽ lưu mật khẩu đã băm (bcrypt).
  email: string
  role: Role
  locked: boolean
  lastLoginAt: string | null // null = chưa từng đăng nhập (dùng để biết tài khoản "rác" có xóa được không)
}

// Hồ sơ bệnh nhân (bảng benh_nhan). Khách vãng lai cũng có hồ sơ, chỉ là accountId = null.
export interface Patient {
  id: number
  accountId: number | null
  name: string
  phone: string
  birthYear: number | null
  gender: Gender | null
}

// Bác sĩ. Tên bác sĩ lấy từ tài khoản gắn với bác sĩ đó (accountId), không lưu 2 nơi.
export interface Doctor {
  id: number
  accountId: number
  specialty: string
  price: number // tiền khám
}

// Bác sĩ khi hiển thị: có thêm tên đầy đủ và trạng thái còn nhận lịch hay không.
export interface DoctorView extends Doctor {
  name: string // vd: "BS. Nguyễn Minh Anh"
  bookable: boolean // false khi tài khoản bác sĩ đã bị khóa
  title?: string | null
  position?: string | null
  strengths?: string | null
  experienceYears?: number | null
  intro?: string | null
}

// ---- Lịch hẹn ----

export type AppointmentStatus = 'booked' | 'arrived' | 'done' | 'cancelled'
export type RecheckOption = 'none' | '1w' | '2w' | '1m'

export interface Appointment {
  id: number
  patientId: number
  doctorId: number
  date: string // dd/MM/yyyy
  time: string // HH:mm
  status: AppointmentStatus
  queueNo: number | null // số thứ tự trong ngày, cấp khi lễ tân xác nhận bệnh nhân đến
  walkIn: boolean // true = khám vãng lai (không đặt trước)
  reason?: string
  // phần bác sĩ ghi sau khi khám
  symptom?: string
  diagnosis?: string
  recheck: RecheckOption
}

// ---- Thuốc, đơn thuốc, hóa đơn ----

export interface Medicine {
  id: number
  name: string
  unit: string
  price: number
  active: boolean // false = ngừng bán: không kê được nữa nhưng đơn cũ vẫn giữ nguyên
}

export interface PrescriptionLine {
  medicineId: number
  qty: number
  unitPrice: number // giá thuốc tại lúc kê đơn (sau này đổi giá cũng không làm sai đơn cũ)
}

// Mới kê -> Chờ thanh toán -> Đã thanh toán -> Đã giao
export type PrescriptionStatus = 'new' | 'waitingPay' | 'paid' | 'delivered'

export interface Prescription {
  id: number
  appointmentId: number
  lines: PrescriptionLine[]
  status: PrescriptionStatus
  pharmacistId: number | null // dược sĩ đã tính tiền / giao thuốc
  deliveredDate: string | null
}

export type PaymentMethod = 'cash' | 'transfer' | 'card'

export interface Invoice {
  id: number
  appointmentId: number
  visitFee: number // tiền khám tại lúc khám
  drugFee: number | null // null = dược sĩ chưa tính tiền thuốc
  paid: boolean
  method: PaymentMethod | null
  paidDate: string | null
  cashierId: number | null
}

// Lần khám cũ (trước khi dùng hệ thống). Khi nối backend thì các lần khám này nằm chung bảng với lịch hẹn.
export interface PastVisit {
  id: number
  patientId: number
  date: string
  doctorName: string
  specialty: string
  diagnosis: string
  medicines: string[]
  recheckText: string
  note?: string
  visitFee: number
  drugFee: number
}

// ---- Mã OTP gửi qua Gmail (bảng otp_code) ----

export type OtpPurpose = 'register' | 'reset'

export interface OtpRequest {
  id: number
  email: string
  purpose: OtpPurpose
  code: string // Backend sẽ chỉ lưu bản băm của mã
  createdAt: number
  expiresAt: number
  wrongTries: number
  verified: boolean // đã nhập đúng mã (dùng cho bước đăng ký)
  used: boolean
}

// ---- Toàn bộ dữ liệu của phòng khám ----

export interface ClinicDB {
  accounts: Account[]
  patients: Patient[]
  doctors: Doctor[]
  medicines: Medicine[]
  appointments: Appointment[]
  prescriptions: Prescription[]
  invoices: Invoice[]
  pastVisits: PastVisit[]
  otps: OtpRequest[]
  sessionUserId: number | null // người đang đăng nhập
}
