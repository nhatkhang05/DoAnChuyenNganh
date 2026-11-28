import type { ReactNode } from 'react'

// Kiểu chung cho ô nhập chữ trong toàn bộ ứng dụng
export const lopONhap =
  'min-h-[44px] w-full rounded-xl border border-[#cfe2df] bg-[#f8fbfa] px-3.5 text-[14px] focus:bg-white focus:outline-2 focus:outline-brand disabled:cursor-not-allowed disabled:bg-[#eceff0] disabled:text-muted'

// Nhãn + ô nhập (bọc trong <label> nên bấm vào nhãn là chọn đúng ô)
export function TruongNhap({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] font-bold">{label}</span>
      {children}
      {hint && <span className="text-[12px] text-muted">{hint}</span>}
    </label>
  )
}

const noticeTones = {
  error: 'bg-[#fde4e2] text-[#9c2018]',
  success: 'bg-[#dcf4e8] text-[#116a40]',
  info: 'bg-[#e0eefa] text-[#1b4d78]',
}

// Hộp thông báo ngắn: lỗi (đỏ), thành công (xanh lá), thông tin (xanh dương). Không có nội dung thì không hiện.
export function HopThongBao({ tone, children }: { tone: keyof typeof noticeTones; children?: ReactNode }) {
  if (!children) return null
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`rounded-xl px-3.5 py-2.5 text-sm font-medium ${noticeTones[tone]}`}>
      {children}
    </div>
  )
}
