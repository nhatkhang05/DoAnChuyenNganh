import { useEffect, useState } from 'react'
import {
  huyLichApi,
  layCuaSoDatLich,
  layLichCuaToi,
  layLichSuKham,
  type LichHenBenhNhan,
  type LichSuKhamBenhNhan,
} from '../../api/benh-nhan'
import { layThongBaoLoi } from '../../api/client'
import { HopThongBao } from '../../components/bieu-mau'
import ThanhCacBuoc from '../../components/ThanhCacBuoc'
import { KhungTrong, NhanTrangThai, Nut, NutLienKet, NutLoc, TheNoiDung, TieuDeTrang } from '../../components/thanh-phan-chung'
import { paymentLabel } from '../../config'
import { dinhDangTien, nhanNgay, nhanThang } from '../../lib/dinh-dang'
import { soSanhNgay } from '../../lib/ngay-thang'
import type { AppointmentStatus } from '../../types'

const statusTag: Record<AppointmentStatus, { tone: 'ok' | 'info' | 'no' | 'gray'; text: string }> = {
  booked: { tone: 'ok', text: 'Đã đặt' },
  arrived: { tone: 'info', text: 'Đã đến, đang chờ khám' },
  done: { tone: 'gray', text: 'Đã khám xong' },
  cancelled: { tone: 'no', text: 'Đã hủy' },
}

export default function LichCuaToi() {
  const [tab, setTab] = useState<'up' | 'past'>('up')
  const [dangTai, setDangTai] = useState(true)
  const [error, setError] = useState('')
  const [cancellingId, setCancellingId] = useState<number | null>(null)
  const [today, setToday] = useState('')
  const [appointments, setAppointments] = useState<LichHenBenhNhan[]>([])
  const [history, setHistory] = useState<LichSuKhamBenhNhan[]>([])

  useEffect(() => {
    let huy = false

    async function taiDuLieu() {
      setDangTai(true)
      setError('')
      try {
        const [cuaSo, dsLich, dsLichSu] = await Promise.all([
          layCuaSoDatLich(),
          layLichCuaToi(),
          layLichSuKham(),
        ])
        if (huy) return
        setToday(cuaSo.today)
        setAppointments(dsLich)
        setHistory(dsLichSu)
      } catch (err) {
        if (!huy) setError(layThongBaoLoi(err))
      } finally {
        if (!huy) setDangTai(false)
      }
    }

    taiDuLieu()
    return () => {
      huy = true
    }
  }, [])

  const upcoming = appointments
    .filter((a) => a.status !== 'done')
    .sort(
      (a, b) =>
        Number(a.status === 'cancelled') - Number(b.status === 'cancelled') ||
        soSanhNgay(a.date, b.date) ||
        a.time.localeCompare(b.time),
    )

  const cancel = async (id: number) => {
    if (!window.confirm('Bạn chắc chắn muốn hủy lịch hẹn này?')) return
    setError('')
    setCancellingId(id)
    try {
      await huyLichApi(id)
      const [dsLich, dsLichSu] = await Promise.all([layLichCuaToi(), layLichSuKham()])
      setAppointments(dsLich)
      setHistory(dsLichSu)
    } catch (err) {
      setError(layThongBaoLoi(err))
    } finally {
      setCancellingId(null)
    }
  }

  return (
    <>
      <TieuDeTrang title="Lịch của tôi" sub="Lịch sắp tới, lịch sử khám và đơn thuốc của bạn." />
      <div className="flex w-fit flex-wrap gap-2 rounded-full bg-white p-1.5 shadow-[0_1px_2px_rgba(16,60,56,.05)]">
        <NutLoc active={tab === 'up'} onClick={() => setTab('up')}>Sắp tới</NutLoc>
        <NutLoc active={tab === 'past'} onClick={() => setTab('past')}>Đã khám</NutLoc>
      </div>
      <HopThongBao tone="error">{error}</HopThongBao>

      {dangTai ? (
        <KhungTrong>Đang tải dữ liệu...</KhungTrong>
      ) : (
        <>
          {tab === 'up' && (
            <div className="flex flex-col gap-[18px]">
              {upcoming.length === 0 && <KhungTrong>Bạn chưa có lịch sắp tới.</KhungTrong>}
              {upcoming.map((a) => {
                const expired = a.status === 'booked' && !!today && soSanhNgay(a.date, today) < 0 // đã qua ngày hẹn mà không đến
                const st = expired ? { tone: 'gray' as const, text: 'Đã qua ngày hẹn' } : statusTag[a.status]
                return (
                  <TheNoiDung key={a.id} className="flex flex-wrap items-center gap-5 p-6">
                    <div className="w-[78px] rounded-[18px] bg-brand-soft py-3 text-center text-[#07685f]">
                      <div className="text-[13px] font-semibold">{nhanThang(a.date)}</div>
                      <div className="text-[32px] font-extrabold leading-[1.1]">{nhanNgay(a.date)}</div>
                    </div>
                    <div className="min-w-[240px] flex-1">
                      <div className="text-xl font-extrabold">{a.time} · {a.doctorName}</div>
                      <div className="text-[14.5px] text-muted">
                        {a.specialty}
                        {a.reason ? ` · Lý do khám: ${a.reason}` : ''}
                        {a.cancelReason ? ` · ${a.cancelReason}` : ''}
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <NhanTrangThai tone={st.tone}>{st.text}</NhanTrangThai>
                        {a.queueNo && <NhanTrangThai tone="info">Số thứ tự {a.queueNo}</NhanTrangThai>}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                      {a.status === 'booked' && !expired && (
                        <>
                          <NutLienKet to={`/benh-nhan/dat-lich?doi=${a.id}`} variant="light" size="sm">Đổi lịch</NutLienKet>
                          <Nut
                            variant="danger"
                            size="sm"
                            disabled={cancellingId === a.id}
                            onClick={() => cancel(a.id)}
                          >
                            {cancellingId === a.id ? 'Đang xử lý...' : 'Hủy lịch'}
                          </Nut>
                        </>
                      )}
                      {(a.status === 'cancelled' || expired) && <NutLienKet to={`/benh-nhan/dat-lich?bacsi=${a.doctorId}`} size="sm">Đặt lại</NutLienKet>}
                    </div>
                  </TheNoiDung>
                )
              })}
              <div className="rounded-xl bg-[#fff6e0] px-4 py-3 text-[13.5px] leading-normal text-[#7a4d00]">
                Đến phòng khám trước giờ hẹn 10 phút để lễ tân xác nhận và cấp số thứ tự.
              </div>
            </div>
          )}

          {tab === 'past' && (
            <div className="flex flex-col gap-[18px]">
              {history.length === 0 && <KhungTrong>Bạn chưa có lần khám nào.</KhungTrong>}
              {history.map((v) => {
                const total = v.total ?? (v.visitFee + (v.drugFee ?? 0))
                return (
                  <TheNoiDung key={v.id} className="flex flex-col gap-[18px] p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <div>
                        <div className="text-[19px] font-extrabold">{v.date} · {v.doctorName}</div>
                        <div className="text-[14.5px] text-muted">{v.specialty} · Chẩn đoán: {v.diagnosis || 'Chưa ghi'}</div>
                      </div>
                      <NhanTrangThai tone="ok">Đã khám xong</NhanTrangThai>
                    </div>
                    {v.prescriptionStatus && <ThanhCacBuoc status={v.prescriptionStatus} />}
                    <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
                      <div className="rounded-[14px] bg-soft px-4 py-3.5 text-[14.5px] leading-relaxed">
                        <div className="text-[13px] text-muted">{v.prescriptionStatus === 'delivered' || !v.prescriptionStatus ? 'Thuốc đã nhận' : 'Thuốc được kê'}</div>
                        {v.lines.length > 0 ? (
                          v.lines.map((l, idx) => (
                            <div key={`${v.id}-${idx}-${l.name}`} className="font-bold">
                              {l.name} x {l.qty} {l.unit}
                            </div>
                          ))
                        ) : (
                          <div className="font-bold">Không kê thuốc</div>
                        )}
                      </div>
                      <div className="rounded-[14px] bg-soft px-4 py-3.5 text-[14.5px] leading-relaxed">
                        <div className="text-[13px] text-muted">Hẹn tái khám</div>
                        <div className="font-bold">{v.recheckDate ? `Ngày ${v.recheckDate}` : 'Không hẹn'}</div>
                      </div>
                      {v.paid ? (
                        <div className="rounded-[14px] border border-[#a7f3d0] bg-[#ecfdf5] px-4 py-3.5 text-[14.5px] leading-relaxed">
                          <div className="text-[13px] font-bold text-[#116a40]">Chi phí đã thanh toán</div>
                          <div>Tiền khám: {dinhDangTien(v.visitFee)} · Thuốc: {dinhDangTien(v.drugFee ?? 0)}</div>
                          <div className="font-extrabold text-deep">Tổng thu: {dinhDangTien(total)} ({paymentLabel(v.method)})</div>
                        </div>
                      ) : (
                        <div className="rounded-[14px] border border-[#f3d9a0] bg-[#fff8e6] px-4 py-3.5 text-[14.5px] leading-relaxed">
                          <div className="text-[13px] font-bold text-[#7a4d00]">Chưa thanh toán</div>
                          <div>Tiền khám: {dinhDangTien(v.visitFee)}</div>
                          <div>Thuốc: {v.drugFee === null ? 'chờ dược sĩ tính tiền' : dinhDangTien(v.drugFee)}</div>
                          <div className="text-[13px] text-muted">Thanh toán tại quầy thu ngân.</div>
                        </div>
                      )}
                    </div>
                  </TheNoiDung>
                )
              })}
            </div>
          )}
        </>
      )}
    </>
  )
}
