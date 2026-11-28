import { useState } from 'react'
import { HopThongBao } from '../../components/bieu-mau'
import ThanhCacBuoc from '../../components/ThanhCacBuoc'
import { Nut, TheNoiDung, KhungTrong, TieuDeTrang, NhanTrangThai, type MauTrangThai } from '../../components/thanh-phan-chung'
import { cacBuocDonThuoc, viTriBuoc } from '../../data/cac-buoc'
import { tongTienThuoc, dinhDangTien } from '../../lib/dinh-dang'
import { findAppointment, findPatient } from '../../store/selectors'
import { useClinic } from '../../store/useClinic'
import type { PrescriptionStatus } from '../../types'

const tone: Record<PrescriptionStatus, MauTrangThai> = { new: 'gray', waitingPay: 'wait', paid: 'info', delivered: 'ok' }
const mainLabel: Record<PrescriptionStatus, string> = {
  new: 'Nhập đơn, tính tiền thuốc',
  waitingPay: 'Chờ bệnh nhân đóng tiền',
  paid: 'Giao thuốc',
  delivered: 'Đã giao thuốc',
}
const hint: Record<PrescriptionStatus, string> = {
  new: 'Kiểm tra đơn rồi bấm để tính tiền thuốc. Hóa đơn sẽ chuyển sang thu ngân.',
  waitingPay: 'Chưa thấy thanh toán nên chưa được giao thuốc.',
  paid: 'Hóa đơn đã thanh toán, có thể giao thuốc cho bệnh nhân.',
  delivered: 'Hoàn tất. Đơn này không còn trong danh sách chờ.',
}
const noteBg: Record<PrescriptionStatus, string> = { new: '#f3f8f7', waitingPay: '#fff6e0', paid: '#e3f1fb', delivered: '#e3f6ec' }

export default function DonThuoc({ mode }: { mode: 'pending' | 'delivered' }) {
  const { db, danhSachBacSi: doctors, tinhTienThuoc: computeDrugFee, giaoThuoc: deliverMedicine } = useClinic()
  const [selId, setSelId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [done, setDone] = useState('') // đơn đã giao sẽ rời khỏi danh sách chờ, nên báo kết quả ở đây

  const list = db.prescriptions.filter((p) => (mode === 'pending' ? p.status !== 'delivered' : p.status === 'delivered'))
  const current = list.find((p) => p.id === selId) ?? list[0]

  const apptOf = (appointmentId: number) => findAppointment(db, appointmentId)
  const patientNameOf = (appointmentId: number) => findPatient(db, apptOf(appointmentId)?.patientId ?? 0)?.name
  const currentAppt = current ? apptOf(current.appointmentId) : undefined

  const mainAction = () => {
    if (!current) return
    const who = patientNameOf(current.appointmentId)
    const err = current.status === 'new' ? computeDrugFee(current.id) : deliverMedicine(current.id)
    setError(err ?? '')
    setDone(err ? '' : current.status === 'new' ? `Đã tính tiền thuốc cho ${who}. Hóa đơn đã chuyển sang thu ngân.` : `Đã giao thuốc cho ${who}.`)
  }

  return (
    <>
      <TieuDeTrang
        title={mode === 'pending' ? 'Đơn thuốc chờ xử lý' : 'Đơn đã giao'}
        sub={mode === 'pending' ? 'Nhập đơn, tính tiền thuốc. Chỉ giao thuốc khi bệnh nhân đã đóng tiền ở thu ngân.' : 'Các đơn thuốc đã giao cho bệnh nhân.'}
      />
      <HopThongBao tone="success">{done}</HopThongBao>
      <div className="flex flex-wrap items-start gap-[22px]">
        <TheNoiDung className="flex min-w-0 max-w-[320px] flex-[1_1_250px] flex-col gap-2.5 p-[18px]">
          <div className="text-base font-bold">Danh sách đơn</div>
          {list.length === 0 && <KhungTrong>{mode === 'pending' ? 'Chưa có đơn thuốc nào. Bác sĩ cần kê đơn và bấm hoàn tất khám.' : 'Chưa giao đơn nào.'}</KhungTrong>}
          {list.map((p) => (
            <button key={p.id} type="button" onClick={() => { setSelId(p.id); setError(''); setDone('') }} className={`flex cursor-pointer flex-col gap-1.5 rounded-[14px] border p-3.5 text-left ${current?.id === p.id ? 'border-[#9fd6cd] bg-[#e8f6f3]' : 'border-line bg-white'}`}>
              <div className="flex items-center justify-between gap-2"><b>{patientNameOf(p.appointmentId)}</b><NhanTrangThai tone={tone[p.status]}>{cacBuocDonThuoc[viTriBuoc[p.status]]}</NhanTrangThai></div>
              <div className="text-[13px] text-muted">{doctors.find((d) => d.id === apptOf(p.appointmentId)?.doctorId)?.name}</div>
            </button>
          ))}
        </TheNoiDung>

        {current && (
          <TheNoiDung className="flex min-w-0 flex-[3_1_480px] flex-col gap-[22px] p-6">
            <div>
              <div className="text-[21px] font-extrabold">Đơn thuốc của {patientNameOf(current.appointmentId)}</div>
              <div className="text-[14.5px] text-muted">Số thứ tự {currentAppt?.queueNo} · Kê ngày {currentAppt?.date}</div>
            </div>
            <ThanhCacBuoc status={current.status} />
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[14.5px]">
                <thead>
                  <tr className="bg-soft text-left text-[12.5px] text-muted">
                    <th className="rounded-l-[10px] px-3 py-2.5">Thuốc</th><th className="px-3 py-2.5">Số lượng</th><th className="px-3 py-2.5">Đơn giá</th><th className="rounded-r-[10px] px-3 py-2.5 text-right">Thành tiền</th>
                  </tr>
                </thead>
                <tbody>
                  {current.lines.map((l) => {
                    const m = db.medicines.find((x) => x.id === l.medicineId)
                    return (
                      <tr key={l.medicineId} className="border-b border-[#edf3f2]">
                        <td className="px-3 py-3.5 font-semibold">{m?.name}</td>
                        <td className="px-3 py-3.5">{l.qty} {m?.unit}</td>
                        <td className="px-3 py-3.5">{dinhDangTien(l.unitPrice)}</td>
                        <td className="px-3 py-3.5 text-right">{dinhDangTien(l.unitPrice * l.qty)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex items-baseline justify-end gap-3.5"><span className="text-[15px] text-muted">Tiền thuốc</span><span className="text-[26px] font-extrabold">{dinhDangTien(tongTienThuoc(current.lines))}</span></div>
            <HopThongBao tone="error">{error}</HopThongBao>
            <div style={{ background: noteBg[current.status] }} className="flex flex-wrap items-center gap-3 rounded-[14px] p-4">
              <Nut disabled={current.status === 'waitingPay' || current.status === 'delivered'} onClick={mainAction}>
                {mainLabel[current.status]}
              </Nut>
              <div className="min-w-[220px] flex-1 text-sm text-[#33504e]">{hint[current.status]}</div>
            </div>
          </TheNoiDung>
        )}
      </div>
    </>
  )
}
