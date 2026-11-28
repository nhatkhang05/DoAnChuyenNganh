import { useState } from 'react'
import { TruongNhap, lopONhap, HopThongBao } from '../../components/bieu-mau'
import { Nut, TheNoiDung, NutLoc, KhungTrong, TieuDeTrang, NhanTrangThai } from '../../components/thanh-phan-chung'
import { recheckLabel, recheckOptions, TODAY } from '../../config'
import { ngayTaiKham } from '../../lib/ngay-thang'
import { chuDongThuoc } from '../../lib/dinh-dang'
import { findPatient } from '../../store/selectors'
import { useClinic } from '../../store/useClinic'
import { useMyDoctor } from '../../store/useMyDoctor'
import type { Appointment, RecheckOption } from '../../types'

export default function DaKham() {
  const { db } = useClinic()
  const me = useMyDoctor()
  const [editingId, setEditingId] = useState<number | null>(null)

  if (!me) {
    return (
      <>
        <TieuDeTrang title="Đã khám hôm nay" />
        <KhungTrong>Tài khoản này chưa được gắn với hồ sơ bác sĩ.</KhungTrong>
      </>
    )
  }

  const done = db.appointments
    .filter((a) => a.date === TODAY && a.doctorId === me.id && a.status === 'done')
    .sort((x, y) => (x.queueNo ?? 0) - (y.queueNo ?? 0))

  return (
    <>
      <TieuDeTrang title="Đã khám hôm nay" sub="Các bệnh nhân bạn đã khám xong trong ngày, kèm bệnh án và đơn thuốc đã lưu." />

      <div className="flex flex-col gap-5">
        {done.length === 0 && <KhungTrong>Hôm nay bạn chưa khám xong bệnh nhân nào.</KhungTrong>}
        {done.map((a) => {
          const patient = findPatient(db, a.patientId)
          const rx = db.prescriptions.find((p) => p.appointmentId === a.id)
          const rd = ngayTaiKham(a.date, a.recheck)
          return (
            <TheNoiDung key={a.id} className="flex flex-col gap-4 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <div className="flex size-11 items-center justify-center rounded-[12px] bg-deep text-base font-extrabold text-white">{a.queueNo}</div>
                  <div>
                    <div className="text-[17px] font-bold">{patient?.name}</div>
                    <div className="text-[13.5px] text-muted">Giờ hẹn {a.time} · SĐT: {patient?.phone}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-bold">Tái khám: {recheckLabel(a.recheck)}</span>
                  <NhanTrangThai tone="ok">Đã khám xong</NhanTrangThai>
                </div>
              </div>

              {editingId === a.id ? (
                <RecordEditor appt={a} onClose={() => setEditingId(null)} />
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="rounded-[14px] bg-soft p-4">
                    <div className="mb-2 text-[13px] font-semibold text-muted">Triệu chứng &amp; chẩn đoán</div>
                    <div className="mb-1.5 text-sm">Triệu chứng: {a.symptom}</div>
                    <div className="text-sm font-bold text-brand">Chẩn đoán: {a.diagnosis}</div>
                  </div>
                  <div className="rounded-[14px] bg-soft p-4">
                    <div className="mb-2 text-[13px] font-semibold text-muted">Đơn thuốc đã kê ({rx?.lines.length ?? 0} loại)</div>
                    {rx ? rx.lines.map((l) => <div key={l.medicineId} className="mb-1 text-sm font-bold">• {chuDongThuoc(l, db.medicines)}</div>) : <div className="text-sm font-bold">Không kê thuốc</div>}
                  </div>
                  <div className="rounded-[14px] bg-soft p-4">
                    <div className="mb-2 text-[13px] font-semibold text-muted">Lịch hẹn tái khám</div>
                    <div className="mb-3 text-sm font-bold">{rd ? `Sau ${recheckLabel(a.recheck)}, ngày ${rd}` : 'Không hẹn tái khám'}</div>
                    <button
                      type="button"
                      onClick={() => setEditingId(a.id)}
                      className="cursor-pointer rounded-lg border border-[#cfe2df] bg-white px-3.5 py-1.5 text-[12.5px] font-bold text-brand hover:bg-brand-soft"
                    >
                      Cập nhật bệnh án
                    </button>
                  </div>
                </div>
              )}
            </TheNoiDung>
          )
        })}
      </div>
    </>
  )
}

// Sửa bệnh án đã ghi (chỉ sửa chữ và hẹn tái khám; đơn thuốc và tiền đã chuyển đi nên không sửa ở đây)
function RecordEditor({ appt, onClose }: { appt: Appointment; onClose: () => void }) {
  const { suaBenhAn: updateExamRecord } = useClinic()
  const [symptom, setSymptom] = useState(appt.symptom ?? '')
  const [diagnosis, setDiagnosis] = useState(appt.diagnosis ?? '')
  const [recheck, setRecheck] = useState<RecheckOption>(appt.recheck)
  const [error, setError] = useState('')

  const save = () => {
    const err = updateExamRecord({ appointmentId: appt.id, symptom, diagnosis, recheck })
    if (err) setError(err)
    else onClose()
  }

  return (
    <div className="flex flex-col gap-3.5 rounded-2xl border-2 border-brand p-4">
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        <TruongNhap label="Triệu chứng"><textarea value={symptom} onChange={(e) => setSymptom(e.target.value)} rows={3} maxLength={2000} className={`${lopONhap} py-3`} /></TruongNhap>
        <TruongNhap label="Chẩn đoán"><textarea value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} rows={3} maxLength={2000} className={`${lopONhap} py-3`} /></TruongNhap>
      </div>
      <div className="flex flex-wrap gap-2">
        {recheckOptions.map((r) => <NutLoc key={r.key} dark={false} active={recheck === r.key} onClick={() => setRecheck(r.key)}>{r.label}</NutLoc>)}
      </div>
      <HopThongBao tone="error">{error}</HopThongBao>
      <div className="flex gap-2.5">
        <Nut size="sm" onClick={save}>Lưu cập nhật</Nut>
        <Nut size="sm" variant="light" onClick={onClose}>Hủy</Nut>
      </div>
    </div>
  )
}
