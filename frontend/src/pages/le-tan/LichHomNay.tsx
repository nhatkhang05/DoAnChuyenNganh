import { useState } from 'react'
import { TruongNhap, lopONhap, HopThongBao } from '../../components/bieu-mau'
import BieuTuong from '../../components/BieuTuong'
import { AnhDaiDien, Nut, TheNoiDung, NutLoc, KhungTrong, TieuDeTrang, NhanTrangThai } from '../../components/thanh-phan-chung'
import { TODAY } from '../../config'
import { chuCaiDau } from '../../lib/dinh-dang'
import { byDateTime, findPatient, nextQueueNo } from '../../store/selectors'
import { useClinic } from '../../store/useClinic'
import type { Gender } from '../../types'

type Tab = 'all' | 'wait' | 'in'

export default function LichHomNay() {
  const { db, danhSachBacSi: doctors, xacNhanDaDen: confirmArrival, dangKyVangLai: registerWalkIn } = useClinic()
  const [tab, setTab] = useState<Tab>('all')
  const [showForm, setShowForm] = useState(false)
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)

  // Form đăng ký khám vãng lai
  const bookable = doctors.filter((d) => d.bookable)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [birthYear, setBirthYear] = useState('')
  const [gender, setGender] = useState<Gender | ''>('')
  const [doctorId, setDoctorId] = useState(0)
  const [reason, setReason] = useState('')

  const today = db.appointments.filter((a) => a.date === TODAY).sort(byDateTime)
  const arrived = today.filter((a) => a.status === 'arrived' || a.status === 'done')
  const waiting = today.filter((a) => a.status === 'booked')
  const nextNo = nextQueueNo(db, TODAY)

  const rows = today.filter((a) => tab === 'all' || (tab === 'wait' && a.status === 'booked') || (tab === 'in' && (a.status === 'arrived' || a.status === 'done')))
  const queue = today.filter((a) => a.status === 'arrived').sort((x, y) => (x.queueNo ?? 0) - (y.queueNo ?? 0))

  const cards = [
    { label: 'Lịch hẹn hôm nay', value: String(today.filter((a) => a.status !== 'cancelled').length), bg: '#e0f3f0', fg: '#07685f' },
    { label: 'Bệnh nhân đã đến', value: String(arrived.length), bg: '#dcf4e8', fg: '#116a40' },
    { label: 'Còn chờ đến', value: String(waiting.length), bg: '#fdf0d5', fg: '#7a4d00' },
    { label: 'Số thứ tự kế tiếp', value: '#' + nextNo, bg: '#e0eefa', fg: '#1b4d78' },
  ]

  const confirm = (appointmentId: number, patientName: string) => {
    const reply = confirmArrival(appointmentId)
    setMessage('error' in reply ? { tone: 'error', text: reply.error } : { tone: 'success', text: `Đã cấp số #${reply.value} cho ${patientName}.` })
  }

  const submitWalkIn = () => {
    const reply = registerWalkIn({
      name, phone, doctorId: doctorId || bookable[0]?.id || 0, reason,
      birthYear: birthYear.trim() ? Number(birthYear) : null,
      gender: gender || null,
    })
    if ('error' in reply) {
      setMessage({ tone: 'error', text: reply.error })
      return
    }
    setMessage({ tone: 'success', text: `Đã cấp số #${reply.value} cho ${name.trim()}.` })
    setName(''); setPhone(''); setBirthYear(''); setGender(''); setReason(''); setShowForm(false)
  }

  return (
    <>
      <TieuDeTrang title="Lịch khám hôm nay" sub="Bệnh nhân đến thì bấm xác nhận, hệ thống cấp số thứ tự ngay.">
        <Nut onClick={() => setShowForm((v) => !v)}><BieuTuong name="plus" size={19} strokeWidth={2.6} /> Đăng ký khám vãng lai</Nut>
      </TieuDeTrang>

      {message && <HopThongBao tone={message.tone}>{message.text}</HopThongBao>}

      {showForm && (
        <TheNoiDung className="flex flex-col gap-3.5 p-5">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <TruongNhap label="Họ tên bệnh nhân"><input value={name} onChange={(e) => setName(e.target.value)} className={lopONhap} /></TruongNhap>
            <TruongNhap label="Số điện thoại"><input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="0901 234 567" className={lopONhap} /></TruongNhap>
            <TruongNhap label="Năm sinh (không bắt buộc)"><input value={birthYear} onChange={(e) => setBirthYear(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" className={lopONhap} /></TruongNhap>
            <TruongNhap label="Giới tính (không bắt buộc)">
              <select value={gender} onChange={(e) => setGender(e.target.value as Gender | '')} className={lopONhap}>
                <option value="">Chưa chọn</option>
                <option value="male">Nam</option>
                <option value="female">Nữ</option>
              </select>
            </TruongNhap>
          </div>
          <div className="flex flex-wrap items-end gap-3.5">
            <div className="min-w-[220px] flex-[1_1_220px]">
              <TruongNhap label="Bác sĩ khám">
                <select value={doctorId || bookable[0]?.id || 0} onChange={(e) => setDoctorId(Number(e.target.value))} className={lopONhap}>
                  {bookable.map((d) => <option key={d.id} value={d.id}>{d.name} – {d.specialty}</option>)}
                </select>
              </TruongNhap>
            </div>
            <div className="min-w-[220px] flex-[2_1_260px]">
              <TruongNhap label="Lý do khám (không bắt buộc)"><input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={255} className={lopONhap} /></TruongNhap>
            </div>
            <Nut disabled={bookable.length === 0} onClick={submitWalkIn}>Cấp số #{nextNo}</Nut>
          </div>
        </TheNoiDung>
      )}

      <div className="flex flex-wrap gap-3.5">
        {cards.map((c) => (
          <TheNoiDung key={c.label} className="flex flex-[1_1_190px] items-center gap-3.5 px-5 py-[18px]">
            <div style={{ background: c.bg, color: c.fg }} className="flex size-12 items-center justify-center rounded-[14px] text-xl font-extrabold">{c.value}</div>
            <div className="text-sm leading-snug text-muted">{c.label}</div>
          </TheNoiDung>
        ))}
      </div>

      <div className="flex flex-wrap items-start gap-[22px]">
        <TheNoiDung className="flex min-w-0 flex-[3_1_520px] flex-col gap-3.5 p-5">
          <div className="flex flex-wrap gap-2">
            <NutLoc active={tab === 'all'} onClick={() => setTab('all')}>Tất cả</NutLoc>
            <NutLoc active={tab === 'wait'} onClick={() => setTab('wait')}>Chờ đến</NutLoc>
            <NutLoc active={tab === 'in'} onClick={() => setTab('in')}>Đã đến</NutLoc>
          </div>
          <div className="flex flex-col gap-2.5">
            {rows.length === 0 && <KhungTrong>Không có lịch nào.</KhungTrong>}
            {rows.map((a) => {
              const d = doctors.find((x) => x.id === a.doctorId)
              const p = findPatient(db, a.patientId)
              const here = a.status === 'arrived' || a.status === 'done'
              return (
                <div key={a.id} className={`flex flex-wrap items-center gap-3.5 rounded-[14px] border px-4 py-3.5 ${here ? 'border-[#cdeadf] bg-[#f4fbf8]' : 'border-line bg-white'}`}>
                  <div className="w-[70px] text-[17px] font-bold text-[#07685f]">{a.time}</div>
                  <AnhDaiDien letter={chuCaiDau(p?.name ?? '?')} />
                  <div className="min-w-0 flex-[1_1_180px]">
                    <div className="flex items-center gap-2 text-[15.5px] font-bold">{p?.name}{a.walkIn && <NhanTrangThai tone="gray">Vãng lai</NhanTrangThai>}</div>
                    <div className="text-[13.5px] text-muted">{d?.name} · {d?.specialty} · {p?.phone}</div>
                  </div>
                  {a.status === 'cancelled' ? <NhanTrangThai tone="no">Đã hủy</NhanTrangThai>
                    : a.status === 'done' ? <NhanTrangThai tone="gray">Đã khám xong</NhanTrangThai>
                    : here ? <NhanTrangThai tone="ok">Đã đến · số {a.queueNo}</NhanTrangThai>
                    : <NhanTrangThai tone="wait">Đã đặt</NhanTrangThai>}
                  <Nut size="sm" disabled={a.status !== 'booked'} onClick={() => confirm(a.id, p?.name ?? '')}>
                    {a.status === 'booked' ? 'Xác nhận đến' : a.status === 'cancelled' ? 'Đã hủy' : 'Đã cấp số'}
                  </Nut>
                </div>
              )
            })}
          </div>
        </TheNoiDung>

        <TheNoiDung className="flex min-w-0 flex-[1_1_280px] flex-col gap-3.5 !bg-deep p-5 text-white">
          <div>
            <div className="text-[17px] font-bold">Hàng chờ khám</div>
            <div className="text-[13.5px] text-[#a9d3ce]">Theo số thứ tự đã cấp</div>
          </div>
          {queue.map((q) => (
            <div key={q.id} className="flex items-center gap-3.5 rounded-[14px] bg-deep-2 px-3.5 py-3">
              <div className="flex size-[46px] items-center justify-center rounded-[13px] bg-mint text-xl font-extrabold text-deep">{q.queueNo}</div>
              <div className="min-w-0">
                <div className="font-semibold">{findPatient(db, q.patientId)?.name}</div>
                <div className="text-[13px] text-[#a9d3ce]">{doctors.find((d) => d.id === q.doctorId)?.name}</div>
              </div>
            </div>
          ))}
          {queue.length === 0 && <div className="text-[13px] text-[#a9d3ce]">Chưa có ai đang chờ.</div>}
        </TheNoiDung>
      </div>
    </>
  )
}
