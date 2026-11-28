import { useEffect, useState } from 'react'
import { OTP_CONFIG } from '../config'
import { useClinic } from '../store/useClinic'
import type { OtpPurpose } from '../types'
import { TruongNhap, lopONhap, HopThongBao } from './bieu-mau'
import NhapOtp from './NhapOtp'

interface Props {
  purpose: OtpPurpose
  email: string
  onEmailChange: (email: string) => void
  code: string
  onCodeChange: (code: string) => void
  locked?: boolean // đã xác thực xong thì khóa ô Gmail và ô mã
  emailLabel: string
  onError: (message: string) => void
}

// Khối "nhập Gmail -> gửi mã -> nhập mã", dùng chung cho đăng ký và quên mật khẩu.
export default function KhuVucOtp({ purpose, email, onEmailChange, code, onCodeChange, locked = false, emailLabel, onError }: Props) {
  const { guiOtp } = useClinic()
  const [sentTo, setSentTo] = useState<string | null>(null) // Gmail đã gửi mã tới
  const [demoCode, setDemoCode] = useState('') // bản chạy thử chưa gửi mail thật nên hiện mã ra màn hình
  const [resendAt, setResendAt] = useState(0)
  const [now, setNow] = useState(() => Date.now())

  // Đếm ngược 45 giây giữa 2 lần gửi
  useEffect(() => {
    if (resendAt <= Date.now()) return
    const timer = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(timer)
  }, [resendAt])
  const waitSeconds = Math.max(0, Math.ceil((resendAt - now) / 1000))

  const changeEmail = (value: string) => {
    onEmailChange(value)
    setSentTo(null) // đổi Gmail thì mã đã gửi không còn đúng chỗ
    setDemoCode('')
    onCodeChange('')
  }

  const send = () => {
    onError('')
    const reply = guiOtp(email, purpose)
    if ('error' in reply) {
      onError(reply.error)
      return
    }
    setSentTo(email.trim().toLowerCase())
    setDemoCode(reply.value)
    setNow(Date.now())
    setResendAt(Date.now() + OTP_CONFIG.resendMs)
    onCodeChange('')
  }

  return (
    <>
      <TruongNhap label={emailLabel}>
        <div className="flex gap-2.5">
          <input
            type="email"
            value={email}
            onChange={(e) => changeEmail(e.target.value)}
            disabled={locked}
            placeholder="ten.ban@gmail.com"
            className={`${lopONhap} flex-1 font-semibold`}
          />
          {!locked && (
            <button
              type="button"
              onClick={send}
              disabled={waitSeconds > 0}
              className="min-h-[44px] cursor-pointer whitespace-nowrap rounded-xl border border-brand bg-[#e8f6f3] px-3.5 text-[13px] font-bold text-brand disabled:cursor-not-allowed disabled:border-[#d6e0de] disabled:bg-[#eceff0] disabled:text-[#6a807d]"
            >
              {waitSeconds > 0 ? `Gửi lại (${waitSeconds}s)` : sentTo ? 'Gửi lại mã' : 'Gửi mã OTP'}
            </button>
          )}
        </div>
      </TruongNhap>

      {sentTo && !locked && (
        <HopThongBao tone="success">
          ✉ Đã gửi mã OTP {OTP_CONFIG.length} số tới {sentTo}.
          {demoCode && (
            <span className="mt-1 block text-[12.5px] font-normal">
              Bản chạy thử chưa gửi mail thật. Mã của bạn là <b className="tracking-widest">{demoCode}</b>
            </span>
          )}
        </HopThongBao>
      )}

      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] font-bold">Mã xác thực OTP ({OTP_CONFIG.length} chữ số trong Gmail)</span>
        <NhapOtp value={code} onChange={onCodeChange} disabled={locked || !sentTo} />
      </div>
    </>
  )
}
