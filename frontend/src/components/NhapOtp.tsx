import { useRef, type ClipboardEvent, type KeyboardEvent } from 'react'
import { OTP_CONFIG } from '../config'
import { chiLaySo } from '../lib/kiem-tra'

export default function NhapOtp({ value, onChange, disabled = false }: { value: string; onChange: (code: string) => void; disabled?: boolean }) {
  const refs = useRef<(HTMLInputElement | null)[]>([])
  const last = OTP_CONFIG.length - 1

  const focus = (i: number) => refs.current[Math.max(0, Math.min(i, last))]?.focus()

  const type = (i: number, raw: string) => {
    const digit = chiLaySo(raw).slice(-1)
    if (!digit) {
      onChange(value.slice(0, i) + value.slice(i + 1)) // xóa chữ số ở ô này
      return
    }
    onChange((value.slice(0, i) + digit + value.slice(i + 1)).slice(0, OTP_CONFIG.length))
    focus(i + 1)
  }

  const paste = (e: ClipboardEvent) => {
    e.preventDefault()
    const code = chiLaySo(e.clipboardData.getData('text')).slice(0, OTP_CONFIG.length)
    onChange(code)
    focus(code.length)
  }

  const keyDown = (i: number, e: KeyboardEvent) => {
    if (e.key === 'Backspace' && !value[i]) focus(i - 1)
  }

  return (
    <div className="grid grid-cols-6 gap-2.5">
      {Array.from({ length: OTP_CONFIG.length }, (_, i) => (
        <input
          key={i}
          ref={(el) => { refs.current[i] = el }}
          value={value[i] ?? ''}
          onChange={(e) => type(i, e.target.value)}
          onKeyDown={(e) => keyDown(i, e)}
          onPaste={paste}
          disabled={disabled}
          inputMode="numeric"
          autoComplete="one-time-code"
          aria-label={`Chữ số OTP thứ ${i + 1}`}
          className="h-[44px] w-full rounded-xl border-[1.5px] border-brand bg-white text-center text-[18px] font-bold text-deep focus:outline-2 focus:outline-brand disabled:bg-[#eceff0]"
        />
      ))}
    </div>
  )
}
