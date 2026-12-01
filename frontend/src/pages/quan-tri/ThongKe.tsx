import { useEffect, useState } from 'react'
import { layThongBaoLoi } from '../../api/client'
import { layThongKeApi, type KhoangThongKe, type ThongKeQuanTri } from '../../api/quan-tri'
import { HopThongBao } from '../../components/bieu-mau'
import { KhungTrong, NutLoc, TheNoiDung, TieuDeTrang } from '../../components/thanh-phan-chung'
import { chuCaiDau, dinhDangTien } from '../../lib/dinh-dang'

const tabs: { key: KhoangThongKe; label: string }[] = [
  { key: 'today', label: 'Hôm nay' },
  { key: 'week', label: '7 ngày qua' },
  { key: 'month', label: 'Tháng này' },
]

function dinhDangSoCot(n: number): string {
  if (n <= 0) return '0'
  if (n >= 1_000_000) {
    return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',')} tr`
  }
  if (n >= 1_000) {
    return `${Math.round(n / 1_000)}k`
  }
  return String(n)
}

export default function ThongKe() {
  const [range, setRange] = useState<KhoangThongKe>('today')
  const [stats, setStats] = useState<ThongKeQuanTri | null>(null)
  const [dangTai, setDangTai] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let huy = false

    async function tai() {
      setDangTai(true)
      setError('')
      try {
        const kq = await layThongKeApi(range)
        if (!huy) setStats(kq)
      } catch (err) {
        if (!huy) setError(layThongBaoLoi(err))
      } finally {
        if (!huy) setDangTai(false)
      }
    }

    tai()
    return () => {
      huy = true
    }
  }, [range])

  const unit = range === 'today' ? 'bác sĩ' : range === 'week' ? 'ngày' : 'tuần'
  const cards: [string, string][] = stats
    ? [
        [range === 'today' ? 'Lịch hẹn hôm nay' : 'Lịch hẹn đã đặt', String(stats.cards.booked)],
        ['Lượt khám hoàn tất', String(stats.cards.done)],
        ['Đơn thuốc đã giao', String(stats.cards.delivered)],
      ]
    : []
  const bars = stats?.bars ?? []
  const maxBar = Math.max(...bars.map((b) => b.value), 0)
  const statusRows = stats
    ? [
        { label: 'Hoàn tất', color: '#0b8f84', value: stats.status.done },
        { label: 'Đang chờ khám', color: '#5b8def', value: stats.status.waiting },
        { label: 'Chưa đến', color: '#e0a526', value: stats.status.booked },
        { label: 'Đã hủy', color: '#e5533d', value: stats.status.cancelled },
        { label: 'Không đến', color: '#7b928f', value: stats.status.noShow },
      ]
    : []
  const statusTotal = Math.max(statusRows.reduce((sum, r) => sum + r.value, 0), 1)

  return (
    <>
      <TieuDeTrang title="Thống kê, báo cáo" sub="Doanh thu chỉ tính các hóa đơn đã thanh toán.">
        <div className="flex flex-wrap gap-2 rounded-full bg-white p-1.5 shadow-[0_1px_2px_rgba(16,60,56,.05)]">
          {tabs.map((t) => <NutLoc key={t.key} active={range === t.key} onClick={() => setRange(t.key)}>{t.label}</NutLoc>)}
        </div>
      </TieuDeTrang>

      <HopThongBao tone="error">{error}</HopThongBao>

      {dangTai && !stats ? (
        <KhungTrong>Đang tải thống kê...</KhungTrong>
      ) : stats ? (
        <>
          <div className="flex flex-wrap gap-3.5">
            <div className="shadow-card flex flex-[2_1_280px] flex-col gap-1.5 rounded-[18px] bg-gradient-to-br from-deep to-brand p-[22px] text-white">
              <div className="text-sm text-[#bfe9e3]">Doanh thu</div>
              <div className="text-[38px] font-extrabold">{dinhDangTien(stats.revenue)}</div>
              <div className="text-[13.5px] text-[#bfe9e3]">Từ hóa đơn đã thanh toán</div>
            </div>
            {cards.map(([label, value]) => (
              <TheNoiDung key={label} className="flex flex-[1_1_170px] flex-col gap-1.5 p-[22px]">
                <div className="text-sm text-muted">{label}</div>
                <div className="text-[32px] font-extrabold">{value}</div>
              </TheNoiDung>
            ))}
          </div>

          <div className="flex flex-wrap items-start gap-[22px]">
            <TheNoiDung className="flex min-w-0 flex-[3_1_420px] flex-col gap-3.5 p-[22px]">
              <div className="text-[17px] font-bold">Doanh thu theo {unit}</div>
              {bars.length === 0 ? (
                <KhungTrong>Chưa có dữ liệu doanh thu.</KhungTrong>
              ) : (
                <>
                  <div className="flex h-[210px] items-end gap-3.5 border-b border-line">
                    {bars.map((b, i) => {
                      const height = maxBar === 0 ? 3 : Math.max(Math.round((b.value / maxBar) * 150), 3)
                      return (
                        <div key={`${b.label}-${i}`} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                          <div className="text-[12.5px] font-semibold">{dinhDangSoCot(b.value)}</div>
                          <div style={{ height }} className="w-full max-w-[46px] rounded-t-[10px] bg-gradient-to-b from-mint to-brand" />
                        </div>
                      )
                    })}
                  </div>
                  <div className="flex gap-3.5">
                    {bars.map((b, i) => (
                      <div key={`${b.label}-${i}`} className="flex-1 text-center text-[12.5px] text-muted">{b.label}</div>
                    ))}
                  </div>
                </>
              )}
            </TheNoiDung>
            <div className="flex min-w-0 flex-[2_1_300px] flex-col gap-[22px]">
              <TheNoiDung className="flex flex-col gap-3.5 p-[22px]">
                <div className="text-[17px] font-bold">Tình trạng lịch hẹn</div>
                {statusRows.map((r) => (
                  <div key={r.label} className="flex flex-col gap-1.5">
                    <div className="flex justify-between text-sm"><span>{r.label}</span><b>{r.value}</b></div>
                    <div className="h-[9px] rounded-[5px] bg-page"><div style={{ width: `${(r.value / statusTotal) * 100}%`, background: r.color }} className="h-[9px] rounded-[5px]" /></div>
                  </div>
                ))}
              </TheNoiDung>
              <TheNoiDung className="flex flex-col gap-3 p-[22px]">
                <div className="text-[17px] font-bold">Lượt khám theo bác sĩ</div>
                {stats.byDoctor.length === 0 && <KhungTrong>Chưa có dữ liệu bác sĩ.</KhungTrong>}
                {stats.byDoctor.map((d) => (
                  <div key={d.doctorId} className="flex items-center gap-3">
                    <div className="flex size-9 items-center justify-center rounded-full bg-[#dff3f0] font-bold text-[#07685f]">{chuCaiDau(d.doctorName)}</div>
                    <div className="flex-1 text-[14.5px]">{d.doctorName}</div>
                    <b>{d.visits}</b>
                  </div>
                ))}
              </TheNoiDung>
            </div>
          </div>
        </>
      ) : null}
    </>
  )
}
