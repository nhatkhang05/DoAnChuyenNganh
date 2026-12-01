import { useCallback, useEffect, useState } from 'react'
import {
  ketThucKhamApi,
  layHangChoBacSi,
  layThuocBacSi,
  type HangChoBacSi,
  type ThuocBacSi,
} from '../../api/bac-si'
import { homNayGiaoDien } from '../../api/chuyen-doi'
import { layThongBaoLoi } from '../../api/client'
import { HopThongBao, lopONhap, TruongNhap } from '../../components/bieu-mau'
import BieuTuong from '../../components/BieuTuong'
import { AnhDaiDien, KhungTrong, NhanTrangThai, Nut, NutLoc, TheNoiDung, TieuDeTrang } from '../../components/thanh-phan-chung'
import { recheckOptions } from '../../config'
import { chuCaiDau, dinhDangTien, nhanGioiTinh } from '../../lib/dinh-dang'
import { ngayTaiKham } from '../../lib/ngay-thang'
import { useSession } from '../../phien/useSession'
import type { RecheckOption } from '../../types'

export default function KhamBenh() {
  const { user } = useSession()
  const [dangTai, setDangTai] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [queue, setQueue] = useState<HangChoBacSi[]>([])
  const [medicines, setMedicines] = useState<ThuocBacSi[]>([])
  const [selId, setSelId] = useState<number | null>(null)
  const [notice, setNotice] = useState('')

  const taiHangCho = useCallback(async () => {
    const dsHangCho = await layHangChoBacSi()
    setQueue(dsHangCho)
  }, [])

  useEffect(() => {
    let huy = false

    async function taiBanDau() {
      setDangTai(true)
      setLoadError('')
      try {
        const [dsHangCho, dsThuoc] = await Promise.all([layHangChoBacSi(), layThuocBacSi()])
        if (huy) return
        setQueue(dsHangCho)
        setMedicines(dsThuoc)
      } catch (err) {
        if (!huy) setLoadError(layThongBaoLoi(err))
      } finally {
        if (!huy) setDangTai(false)
      }
    }

    taiBanDau()
    return () => {
      huy = true
    }
  }, [])

  // Giữ nguyên thứ tự hàng chờ từ backend
  const current = queue.find((a) => a.id === selId) ?? queue[0]

  return (
    <>
      <TieuDeTrang title="Khám bệnh" sub="Chọn bệnh nhân trong hàng chờ, ghi bệnh án, kê đơn và hẹn tái khám.">
        {user?.name && <NhanTrangThai tone="info" className="!px-3.5 !py-2 !text-sm">{user.name}</NhanTrangThai>}
      </TieuDeTrang>

      <HopThongBao tone="error">{loadError}</HopThongBao>
      <HopThongBao tone="success">{notice}</HopThongBao>

      {dangTai ? (
        <KhungTrong>Đang tải hàng chờ khám...</KhungTrong>
      ) : (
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
                  <div className="font-bold">{q.patient.fullName}</div>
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
              medicines={medicines}
              onDone={async (msg) => {
                setNotice(msg)
                setSelId(null)
                try {
                  await taiHangCho()
                } catch (err) {
                  setLoadError(layThongBaoLoi(err))
                }
              }}
            />
          ) : (
            <TheNoiDung className="flex-[3_1_520px] p-8 text-center text-muted">Không có bệnh nhân nào đang chờ khám.</TheNoiDung>
          )}
        </div>
      )}
    </>
  )
}

function ExamForm({
  appt,
  medicines,
  onDone,
}: {
  appt: HangChoBacSi
  medicines: ThuocBacSi[]
  onDone: (msg: string) => Promise<void>
}) {
  const [symptom, setSymptom] = useState(appt.reason ?? '')
  const [diagnosis, setDiagnosis] = useState('')
  const [lines, setLines] = useState<{ medicineId: number; qty: number }[]>([])
  const [recheck, setRecheck] = useState<RecheckOption>('none')
  const [pick, setPick] = useState(medicines[0]?.id ?? 0)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const addDrug = () => {
    const chonId = pick || medicines[0]?.id || 0
    if (!chonId) return
    setLines((l) =>
      l.some((x) => x.medicineId === chonId)
        ? l.map((x) => (x.medicineId === chonId ? { ...x, qty: Math.min(99, x.qty + 1) } : x))
        : [...l, { medicineId: chonId, qty: 1 }],
    )
  }

  const changeQty = (id: number, delta: number) =>
    setLines((l) => l.map((x) => (x.medicineId === id ? { ...x, qty: Math.min(99, Math.max(1, x.qty + delta)) } : x)))

  const finish = async () => {
    if (submitting) return
    setSubmitting(true)
    setError('')
    try {
      const kq = await ketThucKhamApi(appt.id, { symptom, diagnosis, lines, recheck })
      const who = appt.patient.fullName || 'bệnh nhân'
      const msgThuoc = lines.length
        ? `Đã lưu bệnh án cho ${who}. Đơn thuốc đã chuyển cho dược sĩ, bệnh nhân sẽ đóng tiền ở thu ngân.`
        : `Đã lưu bệnh án cho ${who}. Không có đơn thuốc nên chỉ thu tiền khám ở thu ngân.`
      const chiTiet = [
        `Tiền khám: ${dinhDangTien(kq.visitFee)}`,
        kq.recheckDate ? `Ngày tái khám: ${kq.recheckDate}` : '',
      ]
        .filter(Boolean)
        .join(' · ')
      await onDone(`${msgThuoc} (${chiTiet})`)
    } catch (err) {
      setError(layThongBaoLoi(err))
    } finally {
      setSubmitting(false)
    }
  }

  const homNay = homNayGiaoDien()
  const namHienTai = Number(homNay.split('/')[2])
  const tuoi = appt.patient.birthYear ? `${namHienTai - appt.patient.birthYear} tuổi` : ''
  const recheckOn = ngayTaiKham(homNay, recheck)

  return (
    <div className="flex min-w-0 flex-[3_1_520px] flex-col gap-[18px]">
      <TheNoiDung className="flex flex-wrap items-center gap-4 p-5">
        <AnhDaiDien letter={chuCaiDau(appt.patient.fullName || '?')} size={60} />
        <div className="min-w-[220px] flex-1">
          <div className="text-[21px] font-extrabold">{appt.patient.fullName}</div>
          <div className="text-[14.5px] text-muted">
            {[tuoi, nhanGioiTinh(appt.patient.gender), appt.patient.phone].filter(Boolean).join(' · ')}
            {' · '}Số thứ tự {appt.queueNo}{appt.walkIn ? ' · Khám vãng lai' : ''}
          </div>
        </div>
        <div className="rounded-xl bg-soft px-3.5 py-2.5 text-[13.5px] leading-normal">
          <div className="text-muted">Lần khám trước</div>
          <div className="font-semibold">
            {appt.lastVisit
              ? `${appt.lastVisit.date} · ${(appt.lastVisit.diagnosis ?? '').toLowerCase()}`
              : 'Chưa có (khám lần đầu)'}
          </div>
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
              <select value={pick || medicines[0]?.id || 0} onChange={(e) => setPick(Number(e.target.value))} className="min-h-[38px] rounded-[10px] border border-[#cfe2df] bg-white px-2.5 text-sm">
                {medicines.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
              <Nut variant="light" size="sm" disabled={medicines.length === 0} onClick={addDrug}><BieuTuong name="plus" size={17} strokeWidth={2.6} /> Thêm</Nut>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            {lines.map((l) => {
              const m = medicines.find((x) => x.id === l.medicineId)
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
        <Nut disabled={submitting} onClick={finish}>{submitting ? 'Đang lưu...' : 'Hoàn tất khám'}</Nut>
        <div className="min-w-[260px] flex-1 text-[14.5px] text-muted">Bấm khi khám xong. Bệnh án được lưu và đơn thuốc (nếu có) chuyển cho dược sĩ.</div>
      </TheNoiDung>
    </div>
  )
}
