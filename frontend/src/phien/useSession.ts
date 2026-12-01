import { useContext } from 'react'
import { PhienContext } from './phien-context'

export function useSession() {
  const ctx = useContext(PhienContext)
  if (!ctx) throw new Error('useSession phải dùng bên trong <PhienProvider>')
  return ctx
}
