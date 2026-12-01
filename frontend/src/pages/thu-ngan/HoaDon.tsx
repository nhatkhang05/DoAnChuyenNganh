import { useCallback, useEffect, useState } from 'react'
import { layThongBaoLoi } from '../../api/client'
import { layHoaDonApi, thuTienHoaDonApi, type HoaDonThuNgan } from '../../api/thu-ngan'
import { HopThongBao } from '../../components/bieu-mau'
import { KhungTrong, NhanTrangThai, Nut, NutLoc, TheNoiDung, TieuDeTrang } from '../../components/thanh-phan-chung'
import { paymentMethods } from '../../config'
import { dinhDangTien } from '../../lib/dinh-dang'
import type { PaymentMethod } from '../../types'

const totalOf = (i: HoaDonThuNgan) => i.total ?? i.visitFee + (i.drugFee ?? 0)

export default function HoaDon({ mode }: { mode: 'pending' | 'paid' }) {
  const [list, setList] = useState<HoaDonThuNgan[]>([])
  const [dangTai, setDangTai] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [selId, setSelId] = useState<number | null>(null)
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [error, setError] = useState('')
  const [done, setDone] = useState('') // hóa đơn đã thu xong sẽ rời khỏi danh sách chờ, nên báo kết quả ở đây
  const [submitting, setSubmitting] = useState(false)

  const taiDanhSach = useCallback(async () => {
    const ds = await layHoaDonApi(mode)
    setList(ds)
  }, [mode])

  useEffect(() => {
    let huy = false

    async function tai() {
      setDangTai(true)
      setLoadError('')
      setError('')
      setDone('')
      setSelId(null)
      try {
        const ds = await layHoaDonApi(mode)
        if (!huy) setList(ds)
      } catch (err) {
        if (!huy) setLoadError(layThongBaoLoi(err))
      } finally {
        if (!huy) setDangTai(false)
      }
    }

    tai()
    return () => {
      huy = true
    }
  }, [mode])

  const cur = list.find((i) => i.id === selId) ?? list[0]

  const pay = async (invoice: HoaDonThuNgan) => {
    if (submitting) return
    setSubmitting(true)
    setError('')
    setDone('')
    try {
      const kq = await thuTienHoaDonApi(invoice.id, method)
      await taiDanhSach()
      setDone(
        `Đã ghi nhận thu ${dinhDangTien(kq.total)} của ${invoice.patient.fullName}.${
          kq.hasPrescription ? ' Dược sĩ có thể giao thuốc.' : ' Không có thuốc nên bệnh nhân có thể ra về.'
        }`,
      )
    } catch (err) {
      setError(layThongBaoLoi(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <TieuDeTrang
        title={mode === 'pending' ? 'Hóa đơn chờ thu' : 'Hóa đơn đã thu'}
        sub={mode === 'pending' ? 'Tổng tiền = tiền khám + tiền thuốc. Thu xong thì ghi nhận để dược sĩ giao thuốc.' : 'Các hóa đơn đã ghi nhận thanh toán.'}
      />
      <HopThongBao tone="error">{loadError}</HopThongBao>
      <HopThongBao tone="success">{done}</HopThongBao>
      {dangTai ? (
        <KhungTrong>Đang tải dữ liệu...</KhungTrong>
      ) : (
        <div className="flex flex-wrap items-start gap-[22px]">
          <TheNoiDung className="flex min-w-0 max-w-[320px] flex-[1_1_250px] flex-col gap-2.5 p-[18px]">
            <div className="text-base font-bold">Danh sách hóa đơn</div>
            {list.length === 0 && <KhungTrong>{mode === 'pending' ? 'Chưa có hóa đơn nào. Bác sĩ cần khám xong bệnh nhân trước.' : 'Chưa thu hóa đơn nào.'}</KhungTrong>}
            {list.map((i) => (
              <button key={i.id} type="button" onClick={() => { setSelId(i.id); setError(''); setDone('') }} className={`flex cursor-pointer flex-col gap-1.5 rounded-[14px] border p-3.5 text-left ${cur?.id === i.id ? 'border-[#9fd6cd] bg-[#e8f6f3]' : 'border-line bg-white'}`}>
                <div className="flex items-center justify-between gap-2"><b>{i.patient.fullName}</b><NhanTrangThai tone={i.paid ? 'ok' : i.drugFee === null ? 'gray' : 'wait'}>{i.paid ? 'Đã thu' : i.drugFee === null ? 'Chờ tính thuốc' : 'Chưa thu'}</NhanTrangThai></div>
                <div className="text-[13px] text-muted">Số thứ tự {i.queueNo ?? '—'} · {i.drugFee === null ? dinhDangTien(i.visitFee) + ' + thuốc' : dinhDangTien(totalOf(i))}{i.drugFee === 0 ? ' (không có thuốc)' : ''}</div>
              </button>
            ))}
          </TheNoiDung>

          {cur && (
            <TheNoiDung className="flex min-w-0 flex-[3_1_480px] flex-col gap-5 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div>
                  <div className="text-[21px] font-extrabold">Hóa đơn của {cur.patient.fullName}</div>
                  <div className="text-[14.5px] text-muted">Khám ngày {cur.date} · {cur.doctorName}</div>
                </div>
                <NhanTrangThai tone={cur.paid ? 'ok' : 'wait'} className="!px-3.5 !py-[7px] !text-sm">{cur.paid ? 'Đã thanh toán' : 'Chưa thanh toán'}</NhanTrangThai>
              </div>
              <table className="w-full border-collapse text-[14.5px]">
                <thead>
                  <tr className="bg-soft text-left text-[12.5px] text-muted"><th className="rounded-l-[10px] px-3 py-2.5">Khoản mục</th><th className="rounded-r-[10px] px-3 py-2.5 text-right">Thành tiền</th></tr>
                </thead>
                <tbody>
                  <tr className="border-b border-[#edf3f2]"><td className="px-3 py-3.5">Tiền khám</td><td className="px-3 py-3.5 text-right">{dinhDangTien(cur.visitFee)}</td></tr>
                  <tr className="border-b border-[#edf3f2]">
                    <td className="px-3 py-3.5">{cur.hasPrescription ? 'Tiền thuốc (dược sĩ đã tính)' : 'Tiền thuốc (không kê thuốc)'}</td>
                    <td className="px-3 py-3.5 text-right">{cur.drugFee === null ? 'Chờ dược sĩ tính' : dinhDangTien(cur.drugFee)}</td>
                  </tr>
                </tbody>
              </table>
              <div className="flex items-center justify-between gap-3.5 rounded-2xl bg-deep px-5 py-[18px] text-white">
                <span className="text-[15px] text-[#a9d3ce]">Tổng tiền cần thu</span>
                <span className="text-[32px] font-extrabold">{cur.drugFee === null ? '—' : dinhDangTien(totalOf(cur))}</span>
              </div>
              <div className="flex flex-col gap-2">
                <div className="text-sm font-semibold">Hình thức thu tại quầy</div>
                <div className="flex flex-wrap gap-2">
                  {paymentMethods.map((m) => (
                    <NutLoc
                      key={m.key}
                      dark={false}
                      disabled={!m.enabled || cur.paid}
                      title={m.enabled ? undefined : 'Chưa hỗ trợ, hiện chỉ thu tiền mặt'}
                      active={(cur.paid ? cur.method : method) === m.key}
                      onClick={() => setMethod(m.key)}
                    >
                      {m.label}{m.enabled ? '' : ' (chưa hỗ trợ)'}
                    </NutLoc>
                  ))}
                </div>
              </div>
              <HopThongBao tone="error">{error}</HopThongBao>
              <div className="flex flex-wrap items-center gap-3 pt-1.5">
                <Nut disabled={submitting || cur.paid || !cur.canPay} onClick={() => pay(cur)}>
                  {submitting ? 'Đang xử lý...' : cur.paid ? 'Đã ghi nhận thanh toán' : 'Ghi nhận đã thanh toán'}
                </Nut>
                <div className="min-w-[220px] flex-1 text-sm text-muted">
                  {cur.paid
                    ? cur.hasPrescription ? 'Đã báo cho dược sĩ: có thể giao thuốc.' : 'Hoàn tất. Không có thuốc nên bệnh nhân có thể ra về.'
                    : cur.drugFee === null ? 'Chờ dược sĩ nhập đơn và tính tiền thuốc rồi mới thu được.' : 'Bấm sau khi bệnh nhân đã đóng đủ tiền.'}
                </div>
              </div>
            </TheNoiDung>
          )}
        </div>
      )}
    </>
  )
}
