import { doctorOfAccount } from './selectors'
import { useClinic } from './useClinic'

export function useMyDoctor() {
  const { db, nguoiDung: user, danhSachBacSi: doctors } = useClinic()
  const mine = user ? doctorOfAccount(db, user.id) : undefined
  return doctors.find((d) => d.id === mine?.id) ?? null
}
