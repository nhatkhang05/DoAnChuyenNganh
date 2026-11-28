import type { PaymentMethod, RecheckOption, Role } from './types'

export const TODAY = '26/10/2026'

export const SLOT_CAPACITY = 3


export const BOOKING_DAYS = 7

export const slotTimes = ['08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '13:30', '14:00', '14:30', '15:00', '15:30']

export const specialties = ['Nội tổng quát', 'Nhi', 'Tai mũi họng', 'Da liễu', 'Ngoại']


export const DEFAULT_PASSWORD = '123456'
export const MIN_PASSWORD_LENGTH = 6

// Mã OTP gửi qua Gmail
export const OTP_CONFIG = {
  length: 6,
  validMs: 10 * 60 * 1000,
  maxWrongTries: 5,
  resendMs: 45 * 1000,
}


export const paymentMethods: { key: PaymentMethod; label: string; enabled: boolean }[] = [
  { key: 'cash', label: 'Tiền mặt', enabled: true },
  { key: 'transfer', label: 'Chuyển khoản', enabled: false },
  { key: 'card', label: 'Quẹt thẻ', enabled: false },
]
export const paymentLabel = (key: PaymentMethod | null) => paymentMethods.find((m) => m.key === key)?.label ?? 'Tiền mặt'

export const recheckOptions: { key: RecheckOption; label: string }[] = [
  { key: 'none', label: 'Không hẹn' },
  { key: '1w', label: '1 tuần' },
  { key: '2w', label: '2 tuần' },
  { key: '1m', label: '1 tháng' },
]
export const recheckLabel = (key: RecheckOption) => recheckOptions.find((o) => o.key === key)?.label ?? 'Không hẹn'

export const roleLabel: Record<Role, string> = {
  patient: 'Bệnh nhân',
  receptionist: 'Lễ tân',
  doctor: 'Bác sĩ',
  pharmacist: 'Dược sĩ',
  cashier: 'Thu ngân',
  admin: 'Quản trị viên',
}
