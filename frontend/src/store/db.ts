
import { taoDuLieuMau } from '../data/du-lieu-mau'
import type { ClinicDB } from '../types'

export const DB_KEY = 'clinic_db_v3'
const SESSION_KEY = 'clinic_session_v3'

const OLD_KEYS = [
  'clinic_user_v2', 'clinic_appointments_v2', 'clinic_prescriptions_v2',
  'clinic_invoices_v2', 'clinic_accounts_v2', 'clinic_doctors_v2', 'clinic_medicines_v2',
]

function looksValid(x: unknown): x is ClinicDB {
  if (!x || typeof x !== 'object') return false
  const o = x as Record<string, unknown>
  return ['accounts', 'patients', 'doctors', 'medicines', 'appointments', 'prescriptions', 'invoices', 'pastVisits', 'otps'].every((k) =>
    Array.isArray(o[k]),
  )
}

function readSession(): number | null {
  try {
    const n = Number(sessionStorage.getItem(SESSION_KEY))
    return Number.isInteger(n) && n > 0 ? n : null
  } catch {
    return null
  }
}

export function loadDb(): ClinicDB {
  try {
    OLD_KEYS.forEach((k) => localStorage.removeItem(k))
    const raw = localStorage.getItem(DB_KEY)
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      if (looksValid(parsed)) {
        const now = Date.now()
        return { ...parsed, otps: parsed.otps.filter((o) => o.expiresAt > now), sessionUserId: readSession() } // bỏ mã OTP đã hết hạn
      }
    }
  } catch {
  }
  return { ...taoDuLieuMau(), sessionUserId: readSession() }
}

export function saveDb(db: ClinicDB): void {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify({ ...db, sessionUserId: null }))
  } catch {
  }
  try {
    if (db.sessionUserId === null) sessionStorage.removeItem(SESSION_KEY)
    else sessionStorage.setItem(SESSION_KEY, String(db.sessionUserId))
  } catch {
  }
}

export function clearSavedDb(): void {
  try {
    localStorage.removeItem(DB_KEY)
  } catch {
  }
}
