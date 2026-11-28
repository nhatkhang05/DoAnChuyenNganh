import { useState } from 'react'
import { TruongNhap, lopONhap, HopThongBao } from '../../components/bieu-mau'
import BieuTuong from '../../components/BieuTuong'
import { AnhDaiDien, Nut, TheNoiDung, NutLoc, KhungTrong, TieuDeTrang, NhanTrangThai } from '../../components/thanh-phan-chung'
import { recheckOptions, TODAY } from '../../config'
import { ngayTaiKham } from '../../lib/ngay-thang'
import { tinhTuoi, nhanGioiTinh, chuCaiDau } from '../../lib/dinh-dang'
import { findPatient, visitHistory } from '../../store/selectors'
import { useClinic } from '../../store/useClinic'
import { useMyDoctor } from '../../store/useMyDoctor'
import type { Appointment, RecheckOption } from '../../types'

export default function KhamBenh() {
  const { db } = useClinic()
  const me = useMyDoctor()
  const [selId, setSelId] = useState<number | null>(null)
  const [notice, setNotice] = useState('')

  if (!me) {
    return (
      <>
        <TieuDeTrang title="Khám bệnh" />
        <KhungTrong>Tài khoản này chưa được gắn với hồ sơ bác sĩ. Hãy nhờ quản trị viên kiểm tra.</KhungTrong>
      </>
    )
  }

  const queue = db.appointments
    .filter((a) => a.date === TODAY && a.doctorId === me.id && a.status === 'arrived')
    .sort((x, y) => (x.queueNo ?? 0) - (y.queueNo ?? 0))
  const current = queue.find((a) => a.id === selId) ?? queue[0]

  return (
    <>
      <TieuDeTrang title="Khám bệnh" sub="Chọn bệnh nhân trong hàng chờ, ghi bệnh án, kê đơn và hẹn tái khám.">
        <NhanTrangThai tone="info" className="!px-3.5 !py-2 !text-sm">{me.name} · {me.specialty}</NhanTrangThai>
      </TieuDeTrang>
      <HopThongBao tone="success">{notice}</HopThongBao>
      <div className="flex flex-wrap items-start gap-[22px]">
        <TheNoiDung className="flex min-w-0 max-w-[320px] flex-[1_1_250px] flex-col gap-2.5 p-[18px]">
          <div className="text-base font-bold">Hàng chờ của bác sĩ</div>
          {queue.length === 0 && <KhungTrong>Chưa có bệnh nhân. Lễ tân cần xác nhận bệnh nhân đến trước.</KhungTrong>}
          {queue.map((q) => (
            <button
              key={q.id}
              type="button"
              onClick={() => setSelId(q.id)}
              className={`flex cursor-pointer items-center gap-3 rounded-[14px] border p-3 text-left ${current?.id === q.id ? 'border-[#9fd6cd] bg-[#e8f6f3]' : 'border-line bg-white'}`}
            >
              <div className="flex size-11 items-center justify-center rounded-[13px] bg-deep text-[19px] font-extrabold text-mint">{q.queueNo}</div>
              <div className="min-w-0 flex-1">
                <div className="font-bold">{findPatient(db, q.patientId)?.name}</div>
                <div className="text-[13px] text-muted">{q.walkIn ? 'Khám vãng lai' : `Hẹn ${q.time}`}</div>
              </div>
              <NhanTrangThai tone={current?.id === q.id ? 'info' : 'gray'}>{current?.id === q.id ? 'Đang khám' : 'Chờ'}</NhanTrangThai>
            </button>
          ))}
        </TheNoiDung>
        {current ? (
          <ExamForm
            key={current.id}
            appt={current}
            onDone={(msg) => { setNotice(msg); setSelId(null) }}
          />
        ) : (
          <TheNoiDung className="flex-[3_1_520px] p-8 text-center text-muted">Không có bệnh nhân nào đang chờ khám.</TheNoiDung>
        )}
      </div>
    </>
  )
}

function ExamForm({ appt, onDone }: { appt: Appointment; onDone: (msg: string) => void }) {
  const { db, ketThucKham: finishExam } = useClinic()
  const patient = findPatient(db, appt.patientId)
  const medicines = db.medicines.filter((m) => m.active) // thuốc ngừng bán không kê được

  const [symptom, setSymptom] = useState(appt.reason ?? '')
  const [diagnosis, setDiagnosis] = useState('')
  const [lines, setLines] = useState<{ medicineId: number; qty: number }[]>([])
  const [recheck, setRecheck] = useState<RecheckOption>('none')
  const [pick, setPick] = useState(medicines[0]?.id ?? 0)
  const [error, setError] = useState('')

  const last = visitHistory(db, appt.patientId)[0]

  const addDrug = () => {
    if (!pick) return
    setLines((l) => (l.some((x) => x.medicineId === pick) ? l.map((x) => (x.medicineId === pick ? { ...x, qty: Math.min(99, x.qty + 1) } : x)) : [...l, { medicineId: pick, qty: 1 }]))
  }
  const changeQty = (id: number, delta: number) =>
    setLines((l) => l.map((x) => (x.medicineId === id ? { ...x, qty: Math.min(99, Math.max(1, x.qty + delta)) } : x)))

  const finish = () => {
    const err = finishExam({ appointmentId: appt.id, symptom, diagnosis, lines, recheck })
    if (err) {
      setError(err)
      return
    }
    const who = patient?.name ?? 'bệnh nhân'
    onDone(
      lines.length
        ? `Đã lưu bệnh án cho ${who}. Đơn thuốc đã chuyển cho dược sĩ, bệnh nhân sẽ đóng tiền ở thu ngân.`
        : `Đã lưu bệnh án cho ${who}. Không có đơn thuốc nên chỉ thu tiền khám ở thu ngân.`,
    )
  }

  const recheckOn = ngayTaiKham(TODAY, recheck)

  return (
    <div className="flex min-w-0 flex-[3_1_520px] flex-col gap-[18px]">
      <TheNoiDung className="flex flex-wrap items-center gap-4 p-5">
        <AnhDaiDien letter={chuCaiDau(patient?.name ?? '?')} size={60} />
        <div className="min-w-[220px] flex-1">
          <div className="text-[21px] font-extrabold">{patient?.name}</div>
          <div className="text-[14.5px] text-muted">
            {[patient?.birthYear ? `${tinhTuoi(patient.birthYear)} tuổi` : '', nhanGioiTinh(patient?.gender ?? null), patient?.phone].filter(Boolean).join(' · ')}
            {' · '}Số thứ tự {appt.queueNo}{appt.walkIn ? ' · Khám vãng lai' : ''}
          </div>
        </div>
        <div className="rounded-xl bg-soft px-3.5 py-2.5 text-[13.5px] leading-normal">
          <div className="text-muted">Lần khám trước</div>
          <div className="font-semibold">{last ? `${last.date} · ${last.diagnosis.toLowerCase()}` : 'Chưa có (khám lần đầu)'}</div>
        </div>
      </TheNoiDung>

      <TheNoiDung className="flex flex-col gap-3.5 p-5">
        <div className="text-[17px] font-bold">Bệnh án</div>
        <div className="flex flex-wrap gap-3.5">
          <div className="min-w-[240px] flex-[1_1_240px]">
            <TruongNhap label="Triệu chứng">
              <textarea value={symptom} onChange={(e) => setSymptom(e.target.value)} rows={3} maxLength={2000} className={`${lopONhap} py-3 text-[15px]`} />
            </TruongNhap>
          </div>
          <div className="min-w-[240px] flex-[1_1_240px]">
            <TruongNhap label="Chẩn đoán, kết quả khám">
              <textarea value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} rows={3} maxLength={2000} placeholder="Nhập chẩn đoán..." className={`${lopONhap} py-3 text-[15px]`} />
            </TruongNhap>
          </div>
        </div>
      </TheNoiDung>

      <div className="flex flex-col gap-[18px]">
        <TheNoiDung className="flex min-w-0 flex-col gap-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="text-[17px] font-bold">Đơn thuốc</div>
            <div className="flex gap-2">
              <select value={pick} onChange={(e) => setPick(Number(e.target.value))} className="min-h-[38px] rounded-[10px] border border-[#cfe2df] bg-white px-2.5 text-sm">
                {medicines.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
              <Nut variant="light" size="sm" disabled={medicines.length === 0} onClick={addDrug}><BieuTuong name="plus" size={17} strokeWidth={2.6} /> Thêm</Nut>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            {lines.map((l) => {
              const m = db.medicines.find((x) => x.id === l.medicineId)
              return (
                <div key={l.medicineId} className="flex items-center gap-3 rounded-xl bg-soft px-3.5 py-2.5">
                  <div className="flex size-[34px] items-center justify-center rounded-[10px] bg-brand-soft text-[#07685f]"><BieuTuong name="pill" size={18} /></div>
                  <div className="flex-1 text-[14.5px] font-semibold">{m?.name}</div>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => changeQty(l.medicineId, -1)} className="size-8 cursor-pointer rounded-lg border border-[#cfe2df] bg-white font-bold">−</button>
                    <span className="min-w-[56px] text-center text-sm font-semibold">{l.qty} {m?.unit}</span>
                    <button type="button" onClick={() => changeQty(l.medicineId, 1)} className="size-8 cursor-pointer rounded-lg border border-[#cfe2df] bg-white font-bold">+</button>
                  </div>
                  <Nut variant="danger" size="sm" onClick={() => setLines((x) => x.filter((y) => y.medicineId !== l.medicineId))}>Bỏ</Nut>
                </div>
              )
            })}
            {lines.length === 0 && <div className="text-sm text-muted">Chưa kê thuốc. Nếu không kê thì chỉ thu tiền khám.</div>}
          </div>
        </TheNoiDung>
        <TheNoiDung className="flex min-w-0 flex-col gap-3 p-5">
          <div className="text-[17px] font-bold">Hẹn tái khám</div>
          <div className="flex flex-wrap gap-2">
            {recheckOptions.map((r) => <NutLoc key={r.key} dark={false} active={recheck === r.key} onClick={() => setRecheck(r.key)}>{r.label}</NutLoc>)}
          </div>
          {recheckOn && <div className="text-[13.5px] text-muted">Ngày tái khám dự kiến: <b>{recheckOn}</b></div>}
        </TheNoiDung>
      </div>

      <HopThongBao tone="error">{error}</HopThongBao>

      <TheNoiDung className="flex flex-wrap items-center gap-3.5 px-5 py-[18px]">
        <Nut onClick={finish}>Hoàn tất khám</Nut>
        <div className="min-w-[260px] flex-1 text-[14.5px] text-muted">Bấm khi khám xong. Bệnh án được lưu và đơn thuốc (nếu có) chuyển cho dược sĩ.</div>
      </TheNoiDung>
    </div>
  )
}
