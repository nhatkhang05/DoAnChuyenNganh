import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { HopThongBao } from '../../components/bieu-mau'
import { Nut, NutLienKet, TheNoiDung, KhungTrong, TieuDeTrang } from '../../components/thanh-phan-chung'
import { SLOT_CAPACITY, slotTimes } from '../../config'
import { cacNgayDatLich } from '../../lib/ngay-thang'
import { chuCaiDau, dinhDangTien } from '../../lib/dinh-dang'
import { findAppointment, patientBusyAt, patientOfAccount, slotLoad } from '../../store/selectors'
import { useClinic } from '../../store/useClinic'

const StepNo = ({ n }: { n: number }) => (
  <div className="flex size-[30px] items-center justify-center rounded-full bg-deep font-bold text-mint">{n}</div>
)

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between gap-2.5"><span className="text-muted">{label}</span><b>{value}</b></div>
)

// Trang này dùng cho cả đặt lịch mới (/dat-lich) và đổi lịch (/dat-lich?doi=<mã lịch hẹn>).
export default function DatLich() {
  const { db, nguoiDung: user, danhSachBacSi: doctors, datLich: bookAppointment, doiLich: rescheduleAppointment } = useClinic()
  const [params] = useSearchParams()
  const days = cacNgayDatLich()
  const bookable = doctors.filter((d) => d.bookable)
  const patient = user ? patientOfAccount(db, user.id) : undefined

  // Đổi lịch: chỉ cho lịch của chính mình và đang ở trạng thái "Đã đặt"
  const editing = (() => {
    const appt = findAppointment(db, Number(params.get('doi')))
    return appt && appt.patientId === patient?.id && appt.status === 'booked' ? appt : undefined
  })()

  const wantedDoctor = editing?.doctorId ?? (Number(params.get('bacsi')) || undefined)
  const [doctorId, setDoctorId] = useState(bookable.find((d) => d.id === wantedDoctor)?.id ?? bookable[0]?.id ?? 0)
  const [dayIdx, setDayIdx] = useState(Math.max(0, days.findIndex((d) => d.date === editing?.date)))
  const [time, setTime] = useState(editing?.time ?? '')
  const [reason, setReason] = useState(editing?.reason ?? '')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const doctor = bookable.find((d) => d.id === doctorId)
  const day = days[dayIdx]
  const touch = () => { setDone(false); setError('') }

  if (!doctor) {
    return (
      <>
        <TieuDeTrang title="Đặt lịch khám" />
        <KhungTrong>Hiện chưa có bác sĩ nào nhận lịch. Vui lòng quay lại sau.</KhungTrong>
      </>
    )
  }

  const submit = () => {
    const input = { doctorId: doctor.id, date: day.date, time, reason }
    const err = editing ? rescheduleAppointment(editing.id, input) : bookAppointment(input)
    setError(err ?? '')
    setDone(!err)
  }

  return (
    <>
      <TieuDeTrang title={editing ? 'Đổi lịch khám' : 'Đặt lịch khám'} sub="3 bước: chọn bác sĩ, chọn ngày giờ, xác nhận." />
      <div className="flex flex-wrap items-start gap-[22px]">
        <div className="flex min-w-0 flex-[3_1_520px] flex-col gap-[18px]">
          <TheNoiDung className="flex flex-col gap-3.5 p-[22px]">
            <div className="flex items-center gap-2.5"><StepNo n={1} /><div className="text-[17px] font-bold">Chọn bác sĩ</div></div>
            <div className="flex flex-wrap gap-3">
              {bookable.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => { setDoctorId(d.id); setTime(''); touch() }}
                  className={`flex flex-[1_1_200px] cursor-pointer items-center gap-3 rounded-2xl border-2 px-3.5 py-3 text-left ${doctorId === d.id ? 'border-brand bg-[#e8f6f3]' : 'border-line bg-white'}`}
                >
                  <div className="flex size-11 items-center justify-center rounded-full bg-brand font-extrabold text-white">{chuCaiDau(d.name)}</div>
                  <div>
                    <div className="text-[14.5px] font-bold">{d.name}</div>
                    <div className="text-[13px] text-muted">{d.specialty}</div>
                  </div>
                </button>
              ))}
            </div>
          </TheNoiDung>

          <TheNoiDung className="flex flex-col gap-4 p-[22px]">
            <div className="flex items-center gap-2.5"><StepNo n={2} /><div className="text-[17px] font-bold">Chọn ngày và giờ</div></div>
            <div className="flex flex-wrap gap-2.5">
              {days.map((d, i) => (
                <button
                  key={d.date}
                  type="button"
                  onClick={() => { setDayIdx(i); setTime(''); touch() }}
                  className={`w-[72px] cursor-pointer rounded-2xl border py-2.5 ${dayIdx === i ? 'border-brand bg-brand text-white' : 'border-[#cfe2df] bg-white text-ink'}`}
                >
                  <div className="text-[12.5px] font-medium">{d.dow}</div>
                  <div className="text-[21px] font-extrabold">{d.day}</div>
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2.5">
              {slotTimes.map((t) => {
                // Giờ đã có người đặt, hoặc chính bạn đã có lịch khác vào giờ này (lịch đang đổi thì không tính)
                const left = SLOT_CAPACITY - slotLoad(db, doctor.id, day.date, t, editing?.id) // số chỗ còn lại
                const busy = left <= 0 || (!!patient && patientBusyAt(db, patient.id, day.date, t, editing?.id))
                const on = time === t
                return (
                  <button
                    key={t}
                    type="button"
                    disabled={busy}
                    onClick={() => { setTime(t); touch() }}
                    className={`min-h-[52px] min-w-[92px] cursor-pointer rounded-xl border py-1 text-[14.5px] font-semibold ${
                      busy ? 'cursor-not-allowed border-[#eceff0] bg-[#eceff0] text-[#9aa9a7] line-through' : on ? 'border-brand bg-brand text-white' : 'border-[#cfe2df] bg-white text-ink hover:border-brand'
                    }`}
                  >
                    {t}
                    <span className="block text-[11px] font-normal">{left <= 0 ? 'đã đủ' : `còn ${left} chỗ`}</span>
                  </button>
                )
              })}
            </div>
            <div className="flex flex-wrap gap-4 text-[13px] text-muted"><span>Mỗi khung giờ nhận tối đa {SLOT_CAPACITY} người</span><span>Ô xám gạch ngang: đã đủ người (hoặc bạn đã có lịch giờ đó)</span></div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="ly" className="text-sm font-semibold">Lý do khám (không bắt buộc)</label>
              <textarea id="ly" value={reason} onChange={(e) => { setReason(e.target.value); touch() }} rows={2} maxLength={255} placeholder="Ví dụ: đau họng, ho 3 ngày" className="w-full rounded-xl border border-[#cfe2df] bg-[#f8fbfa] px-3.5 py-3 text-[15px]" />
            </div>
          </TheNoiDung>
        </div>

        <TheNoiDung className="sticky top-4 flex min-w-0 max-w-[380px] flex-[1_1_300px] flex-col gap-4 p-6">
          <div className="flex items-center gap-2.5"><StepNo n={3} /><div className="text-[17px] font-bold">Xác nhận</div></div>
          <div className="flex flex-col gap-2.5 text-[14.5px]">
            <Row label="Bệnh nhân" value={patient?.name ?? user?.name ?? ''} />
            <Row label="Bác sĩ" value={doctor.name} />
            <Row label="Chuyên khoa" value={doctor.specialty} />
            <Row label="Ngày" value={`${day.dow}, ${day.date}`} />
            <Row label="Giờ" value={time || 'Chưa chọn'} />
            <div className="flex justify-between gap-2.5 border-t border-line pt-2.5"><span className="text-muted">Tiền khám</span><b>{dinhDangTien(doctor.price)}</b></div>
          </div>
          <HopThongBao tone="error">{error}</HopThongBao>
          <Nut disabled={!time || done} onClick={submit}>
            {done ? (editing ? 'Đã đổi lịch' : 'Đã đặt lịch') : editing ? 'Xác nhận đổi lịch' : 'Xác nhận đặt lịch'}
          </Nut>
          {done && (
            <>
              <HopThongBao tone="success">
                {editing ? 'Đổi lịch thành công.' : 'Đặt lịch thành công.'} Đến phòng khám đúng giờ, lễ tân sẽ cấp số thứ tự cho bạn.
              </HopThongBao>
              <NutLienKet to="/benh-nhan/lich-cua-toi" variant="light" size="sm">Xem lịch của tôi</NutLienKet>
            </>
          )}
          <div className="text-[13px] leading-normal text-muted">Tiền khám và tiền thuốc đóng ở quầy thu ngân sau khi khám.</div>
        </TheNoiDung>
      </div>
    </>
  )
}
