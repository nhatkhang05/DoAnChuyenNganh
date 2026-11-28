import { useState } from 'react'
import { HopThongBao } from '../../components/bieu-mau'
import { NutLoc, TheNoiDung, TieuDeTrang } from '../../components/thanh-phan-chung'
import { TODAY } from '../../config'
import { thongKeMau } from '../../data/thong-ke-mau'
import { chuCaiDau, dinhDangTien } from '../../lib/dinh-dang'
import { useClinic } from '../../store/useClinic'

type Range = 'today' | 'week' | 'month'
const tabs: { key: Range; label: string }[] = [{ key: 'today', label: 'Hôm nay' }, { key: 'week', label: '7 ngày qua' }, { key: 'month', label: 'Tháng này' }]

interface Bar { label: string; value: number; text: string }

export default function ThongKe() {
  const { db, danhSachBacSi: doctors } = useClinic()
  const [range, setRange] = useState<Range>('today')

  let revenue: string
  let cards: [string, string][]
  let bars: Bar[]
  let unit: string
  let statusRows: { label: string; color: string; value: number }[]
  let visitsByDoctor: number[]

  if (range === 'today') {
    // Hôm nay: tính thật từ dữ liệu. Doanh thu = hóa đơn thu trong hôm nay (không tính hóa đơn của ngày khác).
    const today = db.appointments.filter((a) => a.date === TODAY)
    const paidToday = db.invoices.filter((i) => i.paid && i.paidDate === TODAY)
    const revenueOf = (doctorId?: number) =>
      paidToday
        .filter((i) => doctorId === undefined || db.appointments.find((a) => a.id === i.appointmentId)?.doctorId === doctorId)
        .reduce((sum, i) => sum + i.visitFee + (i.drugFee ?? 0), 0)
    const count = (status: string) => today.filter((a) => a.status === status).length

    revenue = dinhDangTien(revenueOf())
    cards = [
      ['Lịch hẹn hôm nay', String(today.filter((a) => a.status !== 'cancelled').length)],
      ['Lượt khám hoàn tất', String(count('done'))],
      ['Đơn thuốc đã giao', String(db.prescriptions.filter((p) => p.deliveredDate === TODAY).length)],
    ]
    unit = 'bác sĩ (nghìn đồng)'
    bars = doctors.map((d) => ({ label: d.name.split(' ').pop() ?? '', value: revenueOf(d.id) / 1000, text: String(revenueOf(d.id) / 1000) }))
    statusRows = [
      { label: 'Hoàn tất', color: '#0b8f84', value: count('done') },
      { label: 'Đang chờ khám', color: '#5b8def', value: count('arrived') },
      { label: 'Chưa đến', color: '#e0a526', value: count('booked') },
      { label: 'Đã hủy', color: '#e5533d', value: count('cancelled') },
    ]
    visitsByDoctor = doctors.map((d) => today.filter((a) => a.doctorId === d.id && a.status === 'done').length)
  } else {
    const s = thongKeMau[range]
    revenue = String(s.revenue).replace('.', ',') + ' triệu đ'
    cards = [['Lịch hẹn đã đặt', String(s.booked)], ['Lượt khám hoàn tất', String(s.done)], ['Đơn thuốc đã giao', String(s.delivered)]]
    unit = (range === 'week' ? 'ngày' : 'tuần') + ' (triệu đồng)'
    bars = s.labels.map((l, i) => ({ label: l, value: s.values[i], text: String(s.values[i]).replace('.', ',') }))
    statusRows = [
      { label: 'Hoàn tất', color: '#0b8f84', value: s.status[0] },
      { label: 'Đã hủy', color: '#e5533d', value: s.status[1] },
      { label: 'Chưa đến', color: '#e0a526', value: s.status[2] },
    ]
    visitsByDoctor = s.byDoctor
  }

  const maxBar = Math.max(...bars.map((b) => b.value), 1)
  const statusTotal = Math.max(statusRows.reduce((sum, r) => sum + r.value, 0), 1)

  return (
    <>
      <TieuDeTrang title="Thống kê, báo cáo" sub="Doanh thu chỉ tính các hóa đơn đã thanh toán.">
        <div className="flex flex-wrap gap-2 rounded-full bg-white p-1.5 shadow-[0_1px_2px_rgba(16,60,56,.05)]">
          {tabs.map((t) => <NutLoc key={t.key} active={range === t.key} onClick={() => setRange(t.key)}>{t.label}</NutLoc>)}
        </div>
      </TieuDeTrang>

      {range !== 'today' && <HopThongBao tone="info">Số liệu "7 ngày qua" và "Tháng này" là số liệu mẫu để minh họa. Khi nối CSDL sẽ lấy số thật.</HopThongBao>}

      <div className="flex flex-wrap gap-3.5">
        <div className="shadow-card flex flex-[2_1_280px] flex-col gap-1.5 rounded-[18px] bg-gradient-to-br from-deep to-brand p-[22px] text-white">
          <div className="text-sm text-[#bfe9e3]">Doanh thu</div>
          <div className="text-[38px] font-extrabold">{revenue}</div>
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
          <div className="flex h-[210px] items-end gap-3.5 border-b border-line">
            {bars.map((b) => (
              <div key={b.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                <div className="text-[12.5px] font-semibold">{b.text}</div>
                <div style={{ height: Math.max(Math.round((b.value / maxBar) * 150), 3) }} className="w-full max-w-[46px] rounded-t-[10px] bg-gradient-to-b from-mint to-brand" />
              </div>
            ))}
          </div>
          <div className="flex gap-3.5">{bars.map((b) => <div key={b.label} className="flex-1 text-center text-[12.5px] text-muted">{b.label}</div>)}</div>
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
            {doctors.map((d, i) => (
              <div key={d.id} className="flex items-center gap-3">
                <div className="flex size-9 items-center justify-center rounded-full bg-[#dff3f0] font-bold text-[#07685f]">{chuCaiDau(d.name)}</div>
                <div className="flex-1 text-[14.5px]">{d.name}</div>
                <b>{visitsByDoctor[i] ?? 0}</b>
              </div>
            ))}
          </TheNoiDung>
        </div>
      </div>
    </>
  )
}
