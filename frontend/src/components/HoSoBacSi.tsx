import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type MouseEvent,
  type ReactNode,
} from 'react'
import type { BacSiBenhNhan } from '../api/benh-nhan'
import { chuCaiDau, dinhDangTien } from '../lib/dinh-dang'
import { NhanTrangThai, Nut } from './thanh-phan-chung'

export interface HoSoBacSiProps {
  bacSi: BacSiBenhNhan
  gon?: boolean
  mauAnh?: string
}

// Thành phần dùng chung hiển thị hồ sơ chuyên môn của một bác sĩ
export function HoSoBacSi({ bacSi, gon = false, mauAnh = 'from-[#0b8f84] to-[#3fd1c0]' }: HoSoBacSiProps) {
  const hocVi = bacSi.title?.trim() || ''
  const chucVu = bacSi.position?.trim() || ''
  const gioiNhat = bacSi.strengths?.trim() || ''
  const kinhNghiem =
    bacSi.experienceYears !== null && bacSi.experienceYears !== undefined ? bacSi.experienceYears : null
  const gioiThieu = bacSi.intro?.trim() || ''

  const coHoSo = Boolean(hocVi || chucVu || gioiNhat || kinhNghiem !== null || gioiThieu)

  return (
    <div className={`flex flex-col ${gon ? 'gap-2.5 text-[13px]' : 'gap-3.5 text-[13.5px]'}`}>
      <div className="flex items-center gap-3">
        <div
          className={`flex flex-none items-center justify-center rounded-full bg-gradient-to-br ${mauAnh} font-extrabold text-white ${
            gon ? 'size-11 text-base' : 'size-14 text-xl'
          }`}
        >
          {chuCaiDau(bacSi.fullName)}
        </div>
        <div className="min-w-0">
          <div className={`font-extrabold text-ink ${gon ? 'text-[15px]' : 'text-[17px]'}`}>{bacSi.fullName}</div>
          <NhanTrangThai tone="info" className="mt-1">{bacSi.specialty}</NhanTrangThai>
        </div>
      </div>

      {!coHoSo ? (
        <div className="rounded-xl bg-soft px-3 py-2 text-muted">Bác sĩ chưa cập nhật hồ sơ.</div>
      ) : (
        <div className="flex flex-col gap-1.5 leading-relaxed">
          {hocVi && (
            <div>
              <span className="text-muted">Học vị: </span>
              <b className="text-ink">{hocVi}</b>
            </div>
          )}
          {chucVu && (
            <div>
              <span className="text-muted">Chức vụ: </span>
              <b className="text-ink">{chucVu}</b>
            </div>
          )}
          {gioiNhat && (
            <div>
              <span className="text-muted">Giỏi nhất về: </span>
              <span className="font-semibold text-ink">{gioiNhat}</span>
            </div>
          )}
          {kinhNghiem !== null && (
            <div>
              <span className="text-muted">Kinh nghiệm: </span>
              <b className="text-ink">{kinhNghiem} năm</b>
            </div>
          )}
          {gioiThieu && (
            <p className="m-0 rounded-xl bg-soft px-3 py-2 text-ink">{gioiThieu}</p>
          )}
        </div>
      )}

      <div className="flex items-center justify-between border-t border-line pt-2.5 text-sm">
        <span className="text-muted">Tiền khám</span>
        <b className="text-[#07685f]">{dinhDangTien(bacSi.price)}</b>
      </div>
    </div>
  )
}

// Theo dõi người dùng đang đi bằng phím Tab hay bấm chuột/chạm
let dangDungBanPhim = false
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') dangDungBanPhim = true
  })
  window.addEventListener('pointerdown', () => {
    dangDungBanPhim = false
  })
  window.addEventListener('blur', () => {
    dangDungBanPhim = false
  })
}

// Chỉ bật popover trên màn hình máy tính có chuột
function coTheHover(): boolean {
  if (typeof window === 'undefined') return false
  return window.innerWidth >= 768 && window.matchMedia('(hover: hover) and (pointer: fine)').matches
}

// Tính vị trí khung nổi cạnh thẻ, tự đổi bên khi sát mép màn hình
function tinhViTriPopover(rect: DOMRect, popW: number, popH: number) {
  const le = 12
  const vw = window.innerWidth
  const vh = window.innerHeight

  let left = rect.right + le
  if (left + popW > vw - le) {
    const benTrai = rect.left - le - popW
    left = benTrai >= le ? benTrai : Math.max(le, Math.min(rect.left, vw - popW - le))
  }

  let top = Math.max(le, Math.min(rect.top, vh - popH - le))

  // Nếu cả hai bên trái/phải đều chật thì đặt khung lên trên hoặc xuống dưới thẻ
  const chamNgang = left < rect.right && left + popW > rect.left
  if (chamNgang) {
    if (rect.bottom + le + popH <= vh - le) {
      top = rect.bottom + le
    } else if (rect.top - le - popH >= le) {
      top = rect.top - le - popH
    }
  }

  return { top, left }
}

interface KhungTheBacSiProps {
  bacSi: BacSiBenhNhan
  mauAnh?: string
  className?: string
  nutMoClassName?: string
  khiBamThe?: () => void
  chiMoModalKhiKhongHover?: boolean
  phanDau: ReactNode // ảnh, tên và chuyên khoa đặt trong nút bấm mở modal
  children?: ReactNode
}

// Bọc thẻ bác sĩ để tự hiện popover khi chỉ chuột và mở modal khi bấm trên màn nhỏ hoặc Tab
export function KhungTheBacSi({
  bacSi,
  mauAnh,
  className = '',
  nutMoClassName = '',
  khiBamThe,
  chiMoModalKhiKhongHover = false,
  phanDau,
  children,
}: KhungTheBacSiProps) {
  const [rectHover, setRectHover] = useState<DOMRect | null>(null)
  const [moModal, setMoModal] = useState(false)

  const popRef = useRef<HTMLDivElement>(null)
  const nutDongRef = useRef<HTMLButtonElement>(null)
  const nutMoRef = useRef<HTMLElement | null>(null)
  const vuaDongRef = useRef(false)

  const dongModal = useCallback(() => {
    vuaDongRef.current = true
    setMoModal(false)
    requestAnimationFrame(() => {
      nutMoRef.current?.focus()
      requestAnimationFrame(() => {
        vuaDongRef.current = false
      })
    })
  }, [])

  // Đóng popover khi cuộn trang hoặc đổi cỡ cửa sổ
  useEffect(() => {
    if (!rectHover) return
    const anHover = () => setRectHover(null)
    window.addEventListener('scroll', anHover, true)
    window.addEventListener('resize', anHover)
    return () => {
      window.removeEventListener('scroll', anHover, true)
      window.removeEventListener('resize', anHover)
    }
  }, [rectHover])

  // Đóng modal khi bấm Esc và đưa focus vào nút Đóng
  useEffect(() => {
    if (!moModal) return
    nutDongRef.current?.focus()
    const khiNhanPhim = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        dongModal()
      }
    }
    window.addEventListener('keydown', khiNhanPhim)
    return () => window.removeEventListener('keydown', khiNhanPhim)
  }, [moModal, dongModal])

  // Canh lại tọa độ popover theo kích thước thật để không bị cắt ở mép màn hình
  useLayoutEffect(() => {
    if (!rectHover || moModal || !popRef.current) return
    const popW = popRef.current.offsetWidth || 340
    const popH = popRef.current.offsetHeight || 300
    const { top, left } = tinhViTriPopover(rectHover, popW, popH)
    popRef.current.style.top = `${top}px`
    popRef.current.style.left = `${left}px`
  }, [rectHover, moModal])

  const moCuaSo = useCallback((el: HTMLElement) => {
    nutMoRef.current = el
    setRectHover(null)
    setMoModal(true)
  }, [])

  const khiBamNutMo = useCallback(
    (e: MouseEvent<HTMLElement>) => {
      if (chiMoModalKhiKhongHover && coTheHover()) return
      if (chiMoModalKhiKhongHover) {
        e.stopPropagation()
        khiBamThe?.()
      }
      moCuaSo(e.currentTarget)
    },
    [chiMoModalKhiKhongHover, khiBamThe, moCuaSo],
  )

  const khiFocusNutMo = useCallback(
    (e: FocusEvent<HTMLElement>) => {
      if (!dangDungBanPhim || vuaDongRef.current) return
      moCuaSo(e.currentTarget)
    },
    [moCuaSo],
  )

  const viTriTam = rectHover && !moModal ? tinhViTriPopover(rectHover, 340, 300) : null

  return (
    <>
      <div
        onMouseEnter={(e) => {
          if (coTheHover()) setRectHover(e.currentTarget.getBoundingClientRect())
        }}
        onMouseLeave={() => setRectHover(null)}
        onClick={khiBamThe}
        className={className}
      >
        <button
          type="button"
          aria-label={`Xem hồ sơ ${bacSi.fullName}`}
          onClick={khiBamNutMo}
          onFocus={khiFocusNutMo}
          className={nutMoClassName}
        >
          {phanDau}
        </button>
        {children}
      </div>

      {rectHover && !moModal && viTriTam && (
        <div
          ref={popRef}
          role="tooltip"
          style={{ top: viTriTam.top, left: viTriTam.left }}
          className="shadow-card pointer-events-none fixed z-40 w-[340px] max-w-[calc(100vw-24px)] rounded-[18px] border border-line bg-white p-5"
        >
          <HoSoBacSi bacSi={bacSi} mauAnh={mauAnh} />
        </div>
      )}

      {moModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={dongModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Hồ sơ ${bacSi.fullName}`}
            onClick={(e) => e.stopPropagation()}
            className="shadow-card flex max-h-[90vh] w-full max-w-[420px] flex-col gap-4 overflow-y-auto rounded-[20px] border border-line bg-white p-6"
          >
            <HoSoBacSi bacSi={bacSi} mauAnh={mauAnh} />
            <div className="flex justify-end">
              <Nut ref={nutDongRef} variant="light" size="sm" onClick={dongModal}>
                Đóng
              </Nut>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
