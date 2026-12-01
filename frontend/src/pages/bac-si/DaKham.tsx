import { useCallback, useEffect, useState } from 'react'
import { layDanhSachDaKhamBacSi, suaBenhAnApi, type DaKhamBacSi } from '../../api/bac-si'
import { homNayApi } from '../../api/chuyen-doi'
import { layThongBaoLoi } from '../../api/client'
import { HopThongBao, lopONhap, TruongNhap } from '../../components/bieu-mau'
import BieuTuong from '../../components/BieuTuong'
import { KhungTrong, NhanTrangThai, Nut, NutLoc, TheNoiDung, TieuDeTrang } from '../../components/thanh-phan-chung'
import { recheckLabel, recheckOptions } from '../../config'
import type { RecheckOption } from '../../types'

export default function DaKham() {
  const [ngayLoc, setNgayLoc] = useState(homNayApi)
  const [tuKhoa, setTuKhoa] = useState('')
  const [dangTai, setDangTai] = useState(true)
  const [error, setError] = useState('')
  const [done, setDone] = useState<DaKhamBacSi[]>([])
  const [editingId, setEditingId] = useState<number | null>(null)

  const taiDanhSach = useCallback(async (ngay: string, q: string) => {
    setDangTai(true)
    setError('')
    try {
      const tuKhoaSach = q.trim().replace(/\s+/g, ' ')
      const ds = await layDanhSachDaKhamBacSi({
        date: ngay || undefined,
        q: tuKhoaSach.length >= 2 ? tuKhoaSach : undefined,
      })
      setDone(ds)
    } catch (err) {
      setError(layThongBaoLoi(err))
    } finally {
      setDangTai(false)
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      taiDanhSach(ngayLoc, tuKhoa)
    }, tuKhoa.trim() ? 300 : 0)
    return () => window.clearTimeout(timer)
  }, [ngayLoc, tuKhoa, taiDanhSach])

  return (
    <>
      <TieuDeTrang title="Đã khám hôm nay" sub="Các bệnh nhân bạn đã khám xong trong ngày, kèm bệnh án và đơn thuốc đã lưu." />

      <TheNoiDung className="flex flex-wrap items-center gap-3 p-4">
        <div className="flex min-h-11 min-w-[240px] flex-1 items-center gap-2.5 rounded-xl border border-[#cfe2df] bg-[#f8fbfa] px-3.5 text-muted">
          <BieuTuong name="search" size={18} />
          <input
            value={tuKhoa}
            onChange={(e) => setTuKhoa(e.target.value)}
            placeholder="Tìm theo tên hoặc số điện thoại (ít nhất 2 ký tự)..."
            className="min-w-0 flex-1 border-0 bg-transparent text-sm text-ink outline-0"
          />
        </div>
        <input
          type="date"
          value={ngayLoc}
          onChange={(e) => setNgayLoc(e.target.value)}
          className="min-h-11 rounded-xl border border-[#cfe2df] bg-[#f8fbfa] px-3.5 text-sm text-ink outline-0 focus:border-brand"
        />
      </TheNoiDung>

      <HopThongBao tone="error">{error}</HopThongBao>

      <div className="flex flex-col gap-5">
        {dangTai ? (
          <KhungTrong>Đang tải danh sách đã khám...</KhungTrong>
        ) : (
          <>
            {done.length === 0 && <KhungTrong>Không có bệnh nhân đã khám nào phù hợp.</KhungTrong>}
            {done.map((a) => (
              <TheNoiDung key={a.id} className="flex flex-col gap-4 p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div className="flex size-11 items-center justify-center rounded-[12px] bg-deep text-base font-extrabold text-white">{a.queueNo}</div>
                    <div>
                      <div className="text-[17px] font-bold">{a.patient.fullName}</div>
                      <div className="text-[13.5px] text-muted">Giờ hẹn {a.time} · SĐT: {a.patient.phone}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-bold">Tái khám: {recheckLabel(a.recheck)}</span>
                    <NhanTrangThai tone="ok">Đã khám xong</NhanTrangThai>
                  </div>
                </div>

                {editingId === a.id ? (
                  <RecordEditor
                    appt={a}
                    onSaved={async () => {
                      setEditingId(null)
                      await taiDanhSach(ngayLoc, tuKhoa)
                    }}
                    onClose={() => setEditingId(null)}
                  />
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <div className="rounded-[14px] bg-soft p-4">
                      <div className="mb-2 text-[13px] font-semibold text-muted">Triệu chứng &amp; chẩn đoán</div>
                      <div className="mb-1.5 text-sm">Triệu chứng: {a.symptom}</div>
                      <div className="text-sm font-bold text-brand">Chẩn đoán: {a.diagnosis}</div>
                    </div>
                    <div className="rounded-[14px] bg-soft p-4">
                      <div className="mb-2 text-[13px] font-semibold text-muted">Đơn thuốc đã kê ({a.lines.length} loại)</div>
                      {a.lines.length > 0 ? (
                        a.lines.map((l) => (
                          <div key={l.medicineId} className="mb-1 text-sm font-bold">
                            • {l.name} x {l.qty} {l.unit}
                            {l.usage ? ` (${l.usage})` : ''}
                          </div>
                        ))
                      ) : (
                        <div className="text-sm font-bold">Không kê thuốc</div>
                      )}
                    </div>
                    <div className="rounded-[14px] bg-soft p-4">
                      <div className="mb-2 text-[13px] font-semibold text-muted">Lịch hẹn tái khám</div>
                      <div className="mb-3 text-sm font-bold">
                        {a.recheckDate ? `Sau ${recheckLabel(a.recheck)}, ngày ${a.recheckDate}` : 'Không hẹn tái khám'}
                      </div>
                      {a.canEdit && (
                        <button
                          type="button"
                          onClick={() => setEditingId(a.id)}
                          className="cursor-pointer rounded-lg border border-[#cfe2df] bg-white px-3.5 py-1.5 text-[12.5px] font-bold text-brand hover:bg-brand-soft"
                        >
                          Cập nhật bệnh án
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </TheNoiDung>
            ))}
          </>
        )}
      </div>
    </>
  )
}

// Sửa bệnh án đã ghi (chỉ sửa chữ và hẹn tái khám; đơn thuốc và tiền đã chuyển đi nên không sửa ở đây)
function RecordEditor({
  appt,
  onSaved,
  onClose,
}: {
  appt: DaKhamBacSi
  onSaved: () => Promise<void>
  onClose: () => void
}) {
  const [symptom, setSymptom] = useState(appt.symptom ?? '')
  const [diagnosis, setDiagnosis] = useState(appt.diagnosis ?? '')
  const [recheck, setRecheck] = useState<RecheckOption>(appt.recheck)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const save = async () => {
    if (saving) return
    setSaving(true)
    setError('')
    try {
      await suaBenhAnApi(appt.id, { symptom, diagnosis, recheck })
      await onSaved()
    } catch (err) {
      setError(layThongBaoLoi(err))
    } finally {
      setSaving(false)
    }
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
        <Nut size="sm" disabled={saving} onClick={save}>{saving ? 'Đang lưu...' : 'Lưu cập nhật'}</Nut>
        <Nut size="sm" variant="light" disabled={saving} onClick={onClose}>Hủy</Nut>
      </div>
    </div>
  )
}
