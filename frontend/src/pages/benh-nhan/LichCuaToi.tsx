import { useState } from 'react'
import { HopThongBao } from '../../components/bieu-mau'
import ThanhCacBuoc from '../../components/ThanhCacBuoc'
import { Nut, NutLienKet, TheNoiDung, NutLoc, KhungTrong, TieuDeTrang, NhanTrangThai } from '../../components/thanh-phan-chung'
import { paymentLabel, TODAY } from '../../config'
import { soSanhNgay } from '../../lib/ngay-thang'
import { nhanNgay, dinhDangTien, nhanThang } from '../../lib/dinh-dang'
import { byDateTime, patientOfAccount, visitHistory } from '../../store/selectors'
import { useClinic } from '../../store/useClinic'
import type { AppointmentStatus } from '../../types'

const statusTag: Record<AppointmentStatus, { tone: 'ok' | 'info' | 'no' | 'gray'; text: string }> = {
  booked: { tone: 'ok', text: 'Đã đặt' },
  arrived: { tone: 'info', text: 'Đã đến, đang chờ khám' },
  done: { tone: 'gray', text: 'Đã khám xong' },
  cancelled: { tone: 'no', text: 'Đã hủy' },
}

export default function LichCuaToi() {
  const { db, nguoiDung: user, danhSachBacSi: doctors, huyLich: cancelAppointment } = useClinic()
  const [tab, setTab] = useState<'up' | 'past'>('up')
  const [error, setError] = useState('')

  const patient = user ? patientOfAccount(db, user.id) : undefined
  const upcoming = db.appointments
    .filter((a) => a.patientId === patient?.id && a.status !== 'done')
    .sort((a, b) => Number(a.status === 'cancelled') - Number(b.status === 'cancelled') || byDateTime(a, b)) // lịch đã hủy xuống cuối
  const history = patient ? visitHistory(db, patient.id) : []

  const cancel = (id: number) => {
    if (!window.confirm('Bạn chắc chắn muốn hủy lịch hẹn này?')) return
    setError(cancelAppointment(id) ?? '')
  }

  return (
    <>
      <TieuDeTrang title="Lịch của tôi" sub="Lịch sắp tới, lịch sử khám và đơn thuốc của bạn." />
      <div className="flex w-fit flex-wrap gap-2 rounded-full bg-white p-1.5 shadow-[0_1px_2px_rgba(16,60,56,.05)]">
        <NutLoc active={tab === 'up'} onClick={() => setTab('up')}>Sắp tới</NutLoc>
        <NutLoc active={tab === 'past'} onClick={() => setTab('past')}>Đã khám</NutLoc>
      </div>
      <HopThongBao tone="error">{error}</HopThongBao>

      {tab === 'up' && (
        <div className="flex flex-col gap-[18px]">
          {upcoming.length === 0 && <KhungTrong>Bạn chưa có lịch sắp tới.</KhungTrong>}
          {upcoming.map((a) => {
            const d = doctors.find((doc) => doc.id === a.doctorId)
            const expired = a.status === 'booked' && soSanhNgay(a.date, TODAY) < 0 // đã qua ngày hẹn mà không đến
            const st = expired ? { tone: 'gray' as const, text: 'Đã qua ngày hẹn' } : statusTag[a.status]
            return (
              <TheNoiDung key={a.id} className="flex flex-wrap items-center gap-5 p-6">
                <div className="w-[78px] rounded-[18px] bg-brand-soft py-3 text-center text-[#07685f]">
                  <div className="text-[13px] font-semibold">{nhanThang(a.date)}</div>
                  <div className="text-[32px] font-extrabold leading-[1.1]">{nhanNgay(a.date)}</div>
                </div>
                <div className="min-w-[240px] flex-1">
                  <div className="text-xl font-extrabold">{a.time} · {d?.name}</div>
                  <div className="text-[14.5px] text-muted">{d?.specialty}{a.reason ? ` · Lý do khám: ${a.reason}` : ''}</div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <NhanTrangThai tone={st.tone}>{st.text}</NhanTrangThai>
                    {a.queueNo && <NhanTrangThai tone="info">Số thứ tự {a.queueNo}</NhanTrangThai>}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  {a.status === 'booked' && !expired && (
                    <>
                      <NutLienKet to={`/benh-nhan/dat-lich?doi=${a.id}`} variant="light" size="sm">Đổi lịch</NutLienKet>
                      <Nut variant="danger" size="sm" onClick={() => cancel(a.id)}>Hủy lịch</Nut>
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
            const total = v.visitFee + (v.drugFee ?? 0)
            return (
              <TheNoiDung key={v.key} className="flex flex-col gap-[18px] p-6">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div>
                    <div className="text-[19px] font-extrabold">{v.date} · {v.doctorName}</div>
                    <div className="text-[14.5px] text-muted">{v.specialty} · Chẩn đoán: {v.diagnosis || 'Chưa ghi'}</div>
                  </div>
                  <NhanTrangThai tone="ok">Đã khám xong</NhanTrangThai>
                </div>
                {v.rxStatus && <ThanhCacBuoc status={v.rxStatus} />}
                <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
                  <div className="rounded-[14px] bg-soft px-4 py-3.5 text-[14.5px] leading-relaxed">
                    <div className="text-[13px] text-muted">{v.rxStatus === 'delivered' || !v.rxStatus ? 'Thuốc đã nhận' : 'Thuốc được kê'}</div>
                    {v.medicines.length > 0 ? v.medicines.map((m) => <div key={m} className="font-bold">{m}</div>) : <div className="font-bold">Không kê thuốc</div>}
                  </div>
                  <div className="rounded-[14px] bg-soft px-4 py-3.5 text-[14.5px] leading-relaxed">
                    <div className="text-[13px] text-muted">Hẹn tái khám</div>
                    <div className="font-bold">{v.recheckText}</div>
                    {v.note && <div className="text-[13px] text-muted">Ghi chú: {v.note}</div>}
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
  )
}
