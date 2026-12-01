import { useCallback, useEffect, useRef, useState } from 'react'
import { ngayGioGhiNhanSangGiaoDien } from '../api/chuyen-doi'
import { layThongBaoLoi } from '../api/client'
import { danhDauDaDocApi, layThongBaoApi, type ThongBaoItem } from '../api/thong-bao'
import BieuTuong from './BieuTuong'

const CHU_KY_LAM_MOI_MS = 30_000

interface ChuongThongBaoProps {
  buttonClassName?: string
  iconSize?: number
}

// Chuông thông báo dùng chung ở thanh trên cho mọi vai trò.
export default function ChuongThongBao({
  buttonClassName = 'relative flex size-11 items-center justify-center rounded-[13px] bg-page text-[#33504e]',
  iconSize = 21,
}: ChuongThongBaoProps) {
  const [mo, setMo] = useState(false)
  const [items, setItems] = useState<ThongBaoItem[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [dangTaiLanDau, setDangTaiLanDau] = useState(true)
  const [loi, setLoi] = useState('')
  const [dangDocId, setDangDocId] = useState<number | null>(null)

  const hopRef = useRef<HTMLDivElement>(null)
  const conGanRef = useRef(true)

  const taiThongBao = useCallback(async (hienLoi: boolean) => {
    try {
      const kq = await layThongBaoApi()
      if (!conGanRef.current) return
      setItems(kq.items)
      setUnreadCount(kq.unreadCount)
      setLoi('')
    } catch (err) {
      if (!conGanRef.current) return
      if (hienLoi) setLoi(layThongBaoLoi(err))
    } finally {
      if (conGanRef.current) setDangTaiLanDau(false)
    }
  }, [])

  // Tải ngay khi vào trang và tự làm mới mỗi 30 giây, nhớ xóa bộ đếm khi rời trang.
  useEffect(() => {
    conGanRef.current = true
    let huy = false

    async function taiNen() {
      try {
        const kq = await layThongBaoApi()
        if (huy) return
        setItems(kq.items)
        setUnreadCount(kq.unreadCount)
        setLoi('')
      } catch {
        // Bỏ qua lỗi khi tự làm mới nền
      } finally {
        if (!huy) setDangTaiLanDau(false)
      }
    }

    void taiNen()
    const timer = window.setInterval(() => {
      void taiNen()
    }, CHU_KY_LAM_MOI_MS)

    return () => {
      huy = true
      conGanRef.current = false
      window.clearInterval(timer)
    }
  }, [])

  // Đóng danh sách khi bấm ra ngoài hoặc nhấn phím Esc.
  useEffect(() => {
    if (!mo) return

    const khiBamNgoai = (e: MouseEvent) => {
      if (hopRef.current && !hopRef.current.contains(e.target as Node)) {
        setMo(false)
      }
    }
    const khiNhanPhim = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMo(false)
    }

    document.addEventListener('mousedown', khiBamNgoai)
    window.addEventListener('keydown', khiNhanPhim)
    return () => {
      document.removeEventListener('mousedown', khiBamNgoai)
      window.removeEventListener('keydown', khiNhanPhim)
    }
  }, [mo])

  const bamChuong = () => {
    const sapMo = !mo
    setMo(sapMo)
    if (sapMo) {
      void taiThongBao(true)
    }
  }

  const bamMotDong = async (tb: ThongBaoItem) => {
    if (tb.read || dangDocId === tb.id) return
    setDangDocId(tb.id)
    setLoi('')
    try {
      await danhDauDaDocApi(tb.id)
      if (!conGanRef.current) return
      setItems((prev) => {
        const tiepTheo = prev.map((x) => (x.id === tb.id ? { ...x, read: true } : x))
        setUnreadCount(tiepTheo.filter((x) => !x.read).length)
        return tiepTheo
      })
    } catch (err) {
      if (conGanRef.current) setLoi(layThongBaoLoi(err))
    } finally {
      if (conGanRef.current) setDangDocId(null)
    }
  }

  return (
    <div ref={hopRef} className="relative">
      <button
        type="button"
        onClick={bamChuong}
        aria-label={unreadCount > 0 ? `Thông báo (${unreadCount} chưa đọc)` : 'Thông báo'}
        aria-expanded={mo}
        className={`cursor-pointer border-0 ${buttonClassName}`}
      >
        <BieuTuong name="bell" size={iconSize} />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex min-w-[20px] items-center justify-center rounded-full bg-[#e5533d] px-1.5 py-0.5 text-[11px] font-bold leading-none text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {mo && (
        <div
          role="dialog"
          aria-label="Danh sách thông báo"
          className="shadow-card absolute right-0 top-full z-50 mt-2 w-[350px] max-w-[calc(100vw-24px)] overflow-hidden rounded-[18px] border border-line bg-white text-ink"
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <span className="text-[15px] font-bold">Thông báo</span>
            {unreadCount > 0 && (
              <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[12px] font-semibold text-[#07685f]">
                {unreadCount} chưa đọc
              </span>
            )}
          </div>

          {dangTaiLanDau ? (
            <div className="px-4 py-6 text-center text-sm text-muted">Đang tải thông báo...</div>
          ) : (
            <>
              {loi && <div className="border-b border-line bg-[#fde4e2] px-4 py-2.5 text-[13px] font-medium text-[#9c2018]">{loi}</div>}
              {items.length === 0 ? (
                <div className="px-4 py-6 text-center text-sm text-muted">Chưa có thông báo.</div>
              ) : (
                <div className="max-h-[360px] divide-y divide-line overflow-y-auto">
                  {items.map((tb) => (
                    <button
                      key={tb.id}
                      type="button"
                      onClick={() => bamMotDong(tb)}
                      disabled={dangDocId === tb.id}
                      className={`flex w-full cursor-pointer items-start gap-2.5 border-0 px-4 py-3 text-left transition-colors ${
                        tb.read ? 'bg-white hover:bg-soft' : 'bg-[#eef9f7] hover:bg-[#e0f3f0]'
                      }`}
                    >
                      <span
                        className={`mt-1.5 size-2 flex-none rounded-full ${
                          tb.read ? 'bg-transparent' : 'bg-brand'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className={`text-[13.5px] leading-snug ${tb.read ? 'font-normal text-ink' : 'font-semibold text-ink'}`}>
                          {tb.content}
                        </div>
                        <div className="mt-1 text-[11.5px] text-muted">
                          {ngayGioGhiNhanSangGiaoDien(tb.createdAt)}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
