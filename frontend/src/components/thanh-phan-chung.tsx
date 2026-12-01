import type { ComponentPropsWithRef, HTMLAttributes, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router-dom'

// ---- Thẻ nội dung (card) ----
interface TheNoiDungProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
}
export function TheNoiDung({ children, className = '', ...rest }: TheNoiDungProps) {
  return <div className={`shadow-card rounded-[18px] bg-white ${className}`} {...rest}>{children}</div>
}

// ---- Nhãn trạng thái ----
const tones = {
  ok: 'bg-[#dcf4e8] text-[#116a40]',
  wait: 'bg-[#fdf0d5] text-[#7a4d00]',
  no: 'bg-[#fde4e2] text-[#9c2018]',
  info: 'bg-[#e0eefa] text-[#1b4d78]',
  gray: 'bg-[#eceff0] text-[#4a5857]',
}
export type MauTrangThai = keyof typeof tones

export function NhanTrangThai({ tone, children, className = '' }: { tone: MauTrangThai; children: ReactNode; className?: string }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-[11px] py-1 text-[12.5px] font-semibold ${tones[tone]} ${className}`}>
      {children}
    </span>
  )
}

// ---- Nút ----
const variants = {
  primary: 'bg-brand text-white shadow-[0_4px_12px_rgba(11,143,132,.25)] hover:bg-brand-dark',
  light: 'bg-brand-soft text-[#07685f] hover:bg-[#cdebe6]',
  danger: 'bg-[#fdeceb] text-[#a3261d] hover:bg-[#fbdcda]',
  ghost: 'border border-dashed border-[#86b9b4] bg-white text-[#07685f]',
}
const base =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl font-semibold no-underline disabled:cursor-not-allowed disabled:!bg-[#d6e0de] disabled:!text-[#6a807d] disabled:!shadow-none'
const sizes = { md: 'min-h-[46px] px-5 text-[15px]', sm: 'min-h-[38px] rounded-[10px] px-3.5 text-sm' }

interface NutProps extends ComponentPropsWithRef<'button'> {
  variant?: keyof typeof variants
  size?: keyof typeof sizes
}
export function Nut({ variant = 'primary', size = 'md', className = '', ...rest }: NutProps) {
  return <button type="button" className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} {...rest} />
}

interface NutLienKetProps extends LinkProps {
  variant?: keyof typeof variants
  size?: keyof typeof sizes
}
export function NutLienKet({ variant = 'primary', size = 'md', className = '', ...rest }: NutLienKetProps) {
  return <Link className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} {...rest} />
}

// ---- Nút lọc (nút bấm dạng viên thuốc, dùng làm tab / bộ lọc) ----
export function NutLoc({ active, onClick, children, dark = true, disabled = false, title }: { active: boolean; onClick: () => void; children: ReactNode; dark?: boolean; disabled?: boolean; title?: string }) {
  const on = dark ? 'border-deep bg-deep text-white' : 'border-brand bg-brand text-white'
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`inline-flex min-h-10 cursor-pointer items-center rounded-full border px-4 text-[14.5px] font-medium disabled:cursor-not-allowed disabled:opacity-50 ${active ? on : 'border-[#cfe2df] bg-white text-[#1d4a46] hover:border-brand'
        }`}
    >
      {children}
    </button>
  )
}

export function AnhDaiDien({ letter, size = 44, className = '' }: { letter: string; size?: number; className?: string }) {
  return (
    <div
      style={{ width: size, height: size }}
      className={`flex flex-none items-center justify-center rounded-full bg-[#dff3f0] font-bold text-[#07685f] ${className}`}
    >
      {letter}
    </div>
  )
}

export function TieuDeTrang({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3.5">
      <div>
        <h1 className="m-0 mb-1 text-[30px] font-extrabold">{title}</h1>
        {sub && <div className="text-[15px] text-muted">{sub}</div>}
      </div>
      {children}
    </div>
  )
}

export function KhungTrong({ children }: { children: ReactNode }) {
  return <div className="rounded-[14px] bg-soft px-4 py-5 text-center text-sm text-muted">{children}</div>
}
