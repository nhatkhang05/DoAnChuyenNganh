import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { TruongNhap, lopONhap, HopThongBao } from '../../components/bieu-mau'
import BieuTuong from '../../components/BieuTuong'
import { AnhDaiDien, Nut, TheNoiDung, KhungTrong, TieuDeTrang, NhanTrangThai } from '../../components/thanh-phan-chung'
import { TODAY } from '../../config'
import { nhanGioiTinh, chuCaiDau, chuDongThuoc, dinhDangTien } from '../../lib/dinh-dang'
import { byDateTime, nextQueueNo } from '../../store/selectors'
import { useClinic } from '../../store/useClinic'
import { chiLaySo, boDau } from '../../lib/kiem-tra'
import type { Gender, Patient } from '../../types'

export default function HoSo() {
  const { db } = useClinic()
  const [keyword, setKeyword] = useState('')
  const [selectedId, setSelectedId] = useState<number | null>(null)

  const text = boDau(keyword.trim()).toLowerCase()
  const digits = chiLaySo(keyword)
  const patients = db.patients.filter(
    (p) => !text || boDau(p.name).toLowerCase().includes(text) || (digits.length > 0 && chiLaySo(p.phone).includes(digits)),
  )
  const current = patients.find((p) => p.id === selectedId) ?? patients[0]

  // Lịch hôm nay của 1 bệnh nhân (chưa hủy)
  const todayOf = (patientId: number) => db.appointments.find((a) => a.patientId === patientId && a.date === TODAY && a.status !== 'cancelled')

  return (
    <>
      <TieuDeTrang title="Hồ sơ bệnh nhân" sub="Tra cứu, sửa thông tin hành chính và cấp số khám cho bệnh nhân." />

      <div className="flex flex-wrap items-start gap-[22px]">
        <TheNoiDung className="flex min-w-0 flex-[1.25_1_420px] flex-col gap-3.5 p-5">
          <div className="text-base font-bold">Danh sách hồ sơ ({patients.length} bệnh nhân)</div>

          <div className="flex min-h-11 items-center gap-2.5 rounded-xl border border-[#cfe2df] bg-[#f8fbfa] px-3.5 text-muted">
            <BieuTuong name="search" size={18} />
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Tìm theo họ tên hoặc số điện thoại bệnh nhân..."
              className="min-w-0 flex-1 border-0 bg-transparent text-sm text-ink outline-0"
            />
          </div>

          <div className="flex flex-col gap-2.5">
            {patients.length === 0 && <KhungTrong>Không tìm thấy hồ sơ bệnh nhân.</KhungTrong>}
            {patients.map((p) => {
              const visitCount = db.appointments.filter((a) => a.patientId === p.id && a.status === 'done').length + db.pastVisits.filter((v) => v.patientId === p.id).length
              const t = todayOf(p.id)
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedId(p.id)}
                  className={`flex w-full cursor-pointer flex-wrap items-center gap-3.5 rounded-[14px] border px-4 py-3.5 text-left transition ${current?.id === p.id ? 'border-brand bg-[#e8f6f3]' : 'border-transparent bg-soft hover:border-[#cfe2df]'}`}
                >
                  <AnhDaiDien letter={chuCaiDau(p.name)} />
                  <div className="min-w-0 flex-[1_1_180px]">
                    <div className="font-bold text-ink">{p.name}</div>
                    <div className="text-[13px] text-muted">SĐT: {p.phone}</div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {t?.status === 'arrived' ? <NhanTrangThai tone="ok">Đã đến · Số {t.queueNo}</NhanTrangThai>
                      : t?.status === 'done' ? <NhanTrangThai tone="info">Đã khám xong</NhanTrangThai>
                      : t?.status === 'booked' ? <NhanTrangThai tone="wait">Đã đặt {t.time}</NhanTrangThai> : null}
                    <span className="text-[12px] text-muted">Đã khám: {visitCount} lần</span>
                  </div>
                </button>
              )
            })}
          </div>
        </TheNoiDung>

        {/* key={id}: chọn bệnh nhân khác thì form được dựng lại với dữ liệu của người đó */}
        {current && <PatientEditor key={current.id} patient={current} />}
      </div>
    </>
  )
}

function PatientEditor({ patient }: { patient: Patient }) {
  const { db, danhSachBacSi: doctors, capNhatBenhNhan: updatePatient, capNhatLuotKham: updateVisitInfo, dangKyVangLai: registerWalkIn } = useClinic()
  const navigate = useNavigate()

  const mine = db.appointments.filter((a) => a.patientId === patient.id).sort((a, b) => byDateTime(b, a))
  const todayAppt = mine.find((a) => a.date === TODAY && a.status !== 'cancelled')
  const todayOpen = todayAppt && (todayAppt.status === 'booked' || todayAppt.status === 'arrived') ? todayAppt : undefined
  const pastVisits = db.pastVisits.filter((v) => v.patientId === patient.id)
  const bookable = doctors.filter((d) => d.bookable)

  const [name, setName] = useState(patient.name)
  const [phone, setPhone] = useState(patient.phone)
  const [birthYear, setBirthYear] = useState(patient.birthYear ? String(patient.birthYear) : '')
  const [gender, setGender] = useState<Gender | ''>(patient.gender ?? '')
  const [doctorId, setDoctorId] = useState(todayOpen?.doctorId ?? mine[0]?.doctorId ?? bookable[0]?.id ?? 0)
  const [reason, setReason] = useState(todayOpen?.reason ?? '')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')

  // Lưu thông tin hành chính, và bác sĩ/lý do khám của lịch hôm nay nếu có sửa. Trả về true nếu thành công.
  const save = () => {
    setSaved('')
    let err = updatePatient(patient.id, { name, phone, birthYear: birthYear.trim() ? Number(birthYear) : null, gender: gender || null })
    if (!err && todayOpen && (todayOpen.doctorId !== doctorId || (todayOpen.reason ?? '') !== reason.trim())) {
      err = updateVisitInfo(todayOpen.id, doctorId, reason)
    }
    setError(err ?? '')
    return !err
  }

  const queueAction = () => {
    if (!save()) return
    const reply = registerWalkIn({ patientId: patient.id, name, phone, birthYear: null, gender: null, doctorId, reason })
    if ('error' in reply) {
      setError(reply.error)
      return
    }
    navigate('/le-tan')
  }

  const nextNo = nextQueueNo(db, TODAY)

  return (
    <TheNoiDung className="flex min-w-0 flex-[1_1_380px] flex-col gap-4 border-[1.5px] border-brand p-5">
      <div className="flex items-center justify-between gap-3 border-b border-line pb-3.5">
        <div className="flex items-center gap-3">
          <AnhDaiDien letter={chuCaiDau(patient.name)} size={50} />
          <div>
            <div className="text-[18px] font-extrabold text-ink">{patient.name}</div>
            <div className="text-[13px] text-muted">
              Mã hồ sơ: <b>BN-{String(patient.id).padStart(4, '0')}</b>
              {patient.birthYear ? ` · ${nhanGioiTinh(patient.gender) || 'Chưa rõ giới'} · sinh ${patient.birthYear}` : ''}
            </div>
          </div>
        </div>
        {todayAppt?.status === 'arrived' && <NhanTrangThai tone="ok">Đang chờ khám · Số #{todayAppt.queueNo}</NhanTrangThai>}
        {todayAppt?.status === 'booked' && <NhanTrangThai tone="wait">Hẹn hôm nay {todayAppt.time}</NhanTrangThai>}
        {todayAppt?.status === 'done' && <NhanTrangThai tone="info">Hôm nay đã khám xong</NhanTrangThai>}
      </div>

      <HopThongBao tone="error">{error}</HopThongBao>
      <HopThongBao tone="success">{saved}</HopThongBao>

      <div className="flex flex-col gap-3 rounded-2xl border border-[#cfe2df] bg-[#f8fbfa] p-4">
        <div className="text-sm font-bold text-ink">Thông tin hành chính &amp; lịch khám hôm nay</div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TruongNhap label="Họ và tên bệnh nhân"><input value={name} onChange={(e) => setName(e.target.value)} className={lopONhap} /></TruongNhap>
          <TruongNhap label="Số điện thoại"><input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" className={lopONhap} /></TruongNhap>
          <TruongNhap label="Năm sinh"><input value={birthYear} onChange={(e) => setBirthYear(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" className={lopONhap} /></TruongNhap>
          <TruongNhap label="Giới tính">
            <select value={gender} onChange={(e) => setGender(e.target.value as Gender | '')} className={lopONhap}>
              <option value="">Chưa chọn</option>
              <option value="male">Nam</option>
              <option value="female">Nữ</option>
            </select>
          </TruongNhap>
        </div>

        {todayAppt?.status !== 'done' && (
          <>
            <TruongNhap label="Bác sĩ phụ trách khám">
              <select value={doctorId} onChange={(e) => setDoctorId(Number(e.target.value))} className={lopONhap}>
                {bookable.map((d) => <option key={d.id} value={d.id}>{d.specialty} - {d.name} ({dinhDangTien(d.price)})</option>)}
              </select>
            </TruongNhap>
            <TruongNhap label="Lý do khám / triệu chứng">
              <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={255} className={lopONhap} />
            </TruongNhap>
          </>
        )}

        <div className="flex flex-wrap gap-2.5 pt-1">
          <Nut size="sm" variant="light" onClick={() => { if (save()) setSaved('Đã lưu hồ sơ.') }}>Lưu cập nhật hồ sơ</Nut>
          {todayAppt?.status === 'arrived' ? (
            <Nut size="sm" disabled>Đã cấp số #{todayAppt.queueNo} trong hàng chờ</Nut>
          ) : todayAppt?.status === 'done' ? (
            <Nut size="sm" disabled>Hôm nay đã khám xong</Nut>
          ) : (
            <Nut size="sm" disabled={bookable.length === 0} onClick={queueAction}>
              {todayAppt ? 'Xác nhận đến' : 'Đăng ký khám'} &amp; Cấp số #{nextNo}
            </Nut>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="text-sm font-bold text-ink">Lịch sử khám tại phòng khám</div>
        <div className="flex max-h-[260px] flex-col gap-2 overflow-y-auto pr-1">
          {mine.length + pastVisits.length === 0 && <KhungTrong>Chưa có lần khám nào.</KhungTrong>}
          {mine.map((v) => {
            const doc = doctors.find((d) => d.id === v.doctorId)
            const rx = db.prescriptions.find((r) => r.appointmentId === v.id)
            return (
              <div key={v.id} className="rounded-xl bg-soft p-3 text-[13px]">
                <div className="flex items-center justify-between gap-2 font-bold text-ink">
                  <span>{v.date} ({v.time}) · {doc?.name}</span>
                  <NhanTrangThai tone={v.status === 'done' ? 'info' : v.status === 'arrived' ? 'ok' : v.status === 'cancelled' ? 'no' : 'wait'}>
                    {v.status === 'done' ? 'Đã khám' : v.status === 'arrived' ? `Số #${v.queueNo}` : v.status === 'cancelled' ? 'Đã hủy' : 'Đã đặt'}
                  </NhanTrangThai>
                </div>
                <div className="mt-1 text-muted">Chuyên khoa: {doc?.specialty} · Lý do: {v.symptom || v.reason || 'Chưa ghi'}</div>
                {v.diagnosis && <div className="mt-0.5 font-semibold text-brand">Chẩn đoán: {v.diagnosis}</div>}
                {rx && rx.lines.length > 0 && <div className="mt-0.5 text-ink">Đơn thuốc: {rx.lines.map((l) => chuDongThuoc(l, db.medicines)).join(', ')}</div>}
              </div>
            )
          })}
          {pastVisits.map((v) => (
            <div key={`past-${v.id}`} className="rounded-xl bg-soft p-3 text-[13px]">
              <div className="flex items-center justify-between gap-2 font-bold text-ink">
                <span>{v.date} · {v.doctorName}</span>
                <NhanTrangThai tone="info">Đã khám</NhanTrangThai>
              </div>
              <div className="mt-1 text-muted">Chuyên khoa: {v.specialty}</div>
              <div className="mt-0.5 font-semibold text-brand">Chẩn đoán: {v.diagnosis}</div>
              {v.medicines.length > 0 && <div className="mt-0.5 text-ink">Đơn thuốc: {v.medicines.join(', ')}</div>}
            </div>
          ))}
        </div>
      </div>
    </TheNoiDung>
  )
}
